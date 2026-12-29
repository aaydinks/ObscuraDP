# SPDX-FileCopyrightText: 2026 Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""One private gradient step (DP-SGD).

The step works like this. Compute the gradient of the loss for every sampled record
separately. Shrink any record's gradient whose length exceeds the clipping norm $C$, so no
single record can move the sum by more than $C$. Add the shrunk gradients up, add Gaussian
noise with standard deviation $\\sigma C$ to the sum, and divide by the expected batch size
$q \\cdot n$.

Three details matter for the guarantee and are easy to get wrong:

- **Joint clipping.** The length is taken over all parameters of the model together, not
  layer by layer.
- **Fixed divisor.** The sum is divided by the expected batch size, a number that does not
  depend on which records were drawn. Dividing by the actual batch size would leak it.
- **Empty batches.** If no record was drawn, the step still releases noise. Skipping it
  would reveal that the batch was empty.

Models with layers that mix records (batch normalization) are refused, because then one
record's gradient depends on the others and clipping no longer limits its influence.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping

import torch
from torch import nn
from torch.func import functional_call, grad, vmap

from obscuradp.mechanisms.noise import gaussian_noise

LossFunction = Callable[[torch.Tensor, torch.Tensor], torch.Tensor]
Gradients = dict[str, torch.Tensor]

# Gradients are clipped to slightly less than the clipping norm, so that rounding in
# floating-point arithmetic can never leave a record with more influence than was accounted.
CLIP_MARGIN = 1e-6

_MIXING_LAYERS: tuple[type[nn.Module], ...] = (
    nn.modules.batchnorm._BatchNorm,
    nn.modules.batchnorm._LazyNormBase,
)


def check_per_record_model(model: nn.Module) -> None:
    """Refuse models in which one record's output depends on the other records of a batch."""
    for name, module in model.named_modules():
        mixes = isinstance(module, _MIXING_LAYERS) or (
            isinstance(module, nn.modules.instancenorm._InstanceNorm)
            and module.track_running_stats
        )
        if mixes:
            raise ValueError(
                f'layer {name or "(root)"!r} ({type(module).__name__}) mixes the records of a '
                "batch, so per-record clipping cannot limit one record's influence; use "
                'GroupNorm or LayerNorm instead'
            )


def per_record_gradients(
    model: nn.Module,
    loss_fn: LossFunction,
    features: torch.Tensor,
    targets: torch.Tensor,
) -> Gradients:
    """The gradient of the loss for each record separately.

    Args:
        model: The model. Only parameters with ``requires_grad`` are differentiated.
        loss_fn: Called as ``loss_fn(model_output, target)`` on one record at a time (a batch
            of one). Whatever it returns is summed to a single number.
        features: Inputs, one record per row.
        targets: Targets, one per record.

    Returns:
        For every trainable parameter, a tensor whose first dimension runs over the records.
    """
    if features.shape[0] != targets.shape[0]:
        raise ValueError('features and targets must have the same number of records')
    parameters = {
        name: value.detach()
        for name, value in model.named_parameters()
        if value.requires_grad
    }
    if features.shape[0] == 0:
        return {
            name: value.new_zeros((0, *value.shape))
            for name, value in parameters.items()
        }
    buffers = {name: value.detach() for name, value in model.named_buffers()}

    def loss_of_one(
        params: Mapping[str, torch.Tensor], x: torch.Tensor, y: torch.Tensor
    ) -> torch.Tensor:
        output = functional_call(model, (dict(params), buffers), (x.unsqueeze(0),))
        result: torch.Tensor = loss_fn(output, y.unsqueeze(0)).sum()
        return result

    gradients: Gradients = vmap(
        grad(loss_of_one), in_dims=(None, 0, 0), randomness='different'
    )(parameters, features, targets)
    return gradients


def record_norms(gradients: Mapping[str, torch.Tensor]) -> torch.Tensor:
    """Length of each record's gradient over all parameters together (64-bit)."""
    squares = []
    for value in gradients.values():
        wide = value.double()
        # A 64-bit copy made here is squared in place: the same numbers, one array less.
        squared = wide.pow(2) if wide is value else wide.pow_(2)
        squares.append(squared.flatten(1).sum(dim=1))
    if not squares:
        raise ValueError('the model has no trainable parameter')
    return torch.stack(squares).sum(dim=0).sqrt()


def clipped_sum(
    gradients: Mapping[str, torch.Tensor],
    clip_norm: float,
    clip_scale: torch.Tensor | None = None,
) -> Gradients:
    """Shrink each record's gradient to length at most ``clip_norm`` and add them up.

    A record whose gradient is not a finite number contributes nothing. Whatever the data,
    adding or removing one record changes the result by at most ``clip_norm`` in length.

    Args:
        gradients: Per-record gradients, see ``per_record_gradients``.
        clip_norm: The clipping norm $C$.
        clip_scale: Optional factor in (0, 1] for each record. Record $i$ is then limited to
            $C \\cdot s_i$ instead of $C$. No record can exceed $C$, so the guarantee is
            unchanged; this only lets some records count less than others (see
            ``obscuradp.imbalance.ClassWeighted``).
    """
    return _clipped_sum(
        gradients, clip_norm, clip_scale, reuse=isinstance(gradients, _HandedOver)
    )


class _HandedOver(dict[str, torch.Tensor]):
    """Per-record gradients whose maker has no further use for them.

    ``clipped_sum`` may overwrite the arrays of such a mapping while it works, which saves
    one array of the size of all per-record gradients per step. The sum it returns is the
    same number for number. A mapping of any other type is never changed.
    """


def _clipped_sum(
    gradients: Mapping[str, torch.Tensor],
    clip_norm: float,
    clip_scale: torch.Tensor | None,
    *,
    reuse: bool,
) -> Gradients:
    """``clipped_sum``; with ``reuse`` the per-record gradients are overwritten on the way.

    The result is the same either way, number for number.
    """
    factors, finite = _clip_factors(gradients, clip_norm, clip_scale)
    # Almost always every record is finite, and then nothing has to be replaced by zeros.
    all_finite = bool(finite.all())
    total: Gradients = {}
    for name, value in gradients.items():
        shape = (-1, *([1] * (value.dim() - 1)))
        kept = value
        if not all_finite:
            kept = torch.where(finite.view(shape), value, torch.zeros_like(value))
        scale = factors.to(value.dtype).view(shape)
        if reuse and not value.requires_grad:
            total[name] = kept.mul_(scale).sum(dim=0)
        else:
            total[name] = (kept * scale).sum(dim=0)
    return total


def _clip_factors(
    gradients: Mapping[str, torch.Tensor],
    clip_norm: float,
    clip_scale: torch.Tensor | None,
) -> tuple[torch.Tensor, torch.Tensor]:
    """For each record: the factor that shortens its gradient, and whether it is finite."""
    if not clip_norm > 0.0:
        raise ValueError('clip_norm must be positive')
    norms = record_norms(gradients)
    finite = torch.isfinite(norms)
    limit: torch.Tensor | float = clip_norm * (1.0 - CLIP_MARGIN)
    if clip_scale is not None:
        scale = clip_scale.detach().double().flatten().to(norms.device)
        if scale.shape != norms.shape:
            raise ValueError('clip_scale needs exactly one factor per record')
        if scale.numel() > 0 and not bool(((scale > 0.0) & (scale <= 1.0)).all()):
            raise ValueError('every clip_scale factor must be in (0, 1]')
        limit = limit * scale
    factors = torch.where(finite, (limit / norms.clamp_min(1e-300)).clamp(max=1.0), 0.0)
    return factors, finite


def clipped_records(
    gradients: Mapping[str, torch.Tensor],
    clip_norm: float,
    clip_scale: torch.Tensor | None = None,
) -> torch.Tensor:
    """Each record's gradient shortened to length at most ``clip_norm``, one row per record.

    The same clipping as ``clipped_sum``, but the records are kept apart (64-bit, all
    parameters of a record in one row, in the order of the mapping). Needed where every
    record is processed further on its own before the sum, as for whole-number noise.
    """
    factors, finite = _clip_factors(gradients, clip_norm, clip_scale)
    if not gradients:
        raise ValueError('the model has no trainable parameter')
    rows = torch.cat(
        [value.detach().double().flatten(1) for value in gradients.values()], dim=1
    )
    if not bool(finite.all()):
        rows = torch.where(finite.view(-1, 1), rows, torch.zeros_like(rows))
    # ``rows`` was made by ``torch.cat`` above and belongs to this function.
    return rows.mul_(factors.view(-1, 1))


def private_gradient(
    model: nn.Module,
    loss_fn: LossFunction,
    features: torch.Tensor,
    targets: torch.Tensor,
    *,
    clip_norm: float,
    noise_multiplier: float,
    expected_batch_size: float,
    generator: torch.Generator,
    clip_scale: torch.Tensor | None = None,
) -> Gradients:
    """The noisy average gradient of one step.

    $\\tilde g = \\bigl(\\sum_i \\mathrm{clip}_C(g_i) + z\\bigr) / (q n)$ with
    $z \\sim \\mathcal{N}(0, \\sigma^2 C^2 I)$.

    Args:
        model: The model at its current weights.
        loss_fn: Per-record loss, see ``per_record_gradients``.
        features: The records drawn for this step. May be empty.
        targets: Their targets.
        clip_norm: The clipping norm $C$.
        noise_multiplier: $\\sigma$. Must be positive: a step without noise is not private.
        expected_batch_size: $q \\cdot n$, the same real number at every step.
        generator: The random stream of the noise.
        clip_scale: Optional per-record factors in (0, 1], see ``clipped_sum``. The noise is
            always sized for the full clipping norm.
    """
    if not noise_multiplier > 0.0:
        raise ValueError('noise_multiplier must be positive')
    if not expected_batch_size > 0.0:
        raise ValueError('expected_batch_size must be positive')
    total = clipped_sum(
        _HandedOver(per_record_gradients(model, loss_fn, features, targets)),
        clip_norm,
        clip_scale,
    )
    noisy: Gradients = {}
    for name, value in total.items():
        noise = gaussian_noise(
            value.shape, noise_multiplier * clip_norm, generator, dtype=value.dtype
        )
        noisy[name] = (value + noise.to(value.device)) / expected_batch_size
    return noisy
