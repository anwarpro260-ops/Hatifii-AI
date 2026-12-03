"""Conversation data loading and next-byte batch construction."""

from __future__ import annotations

import json
from pathlib import Path

import torch

try:
    from .tokenizer import BOS_ID, EOS_ID, encode
except ImportError:
    from tokenizer import BOS_ID, EOS_ID, encode


def load_conversations(path: str | Path) -> list[dict[str, str]]:
    examples = []
    with Path(path).open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                item = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_number}: {exc}") from exc
            user = item.get("user")
            assistant = item.get("assistant")
            if not isinstance(user, str) or not isinstance(assistant, str) or not user.strip() or not assistant.strip():
                raise ValueError(f"Line {line_number} needs non-empty user and assistant strings")
            examples.append({"user": user.strip(), "assistant": assistant.strip()})
    if not examples:
        raise ValueError("The training corpus is empty")
    return examples


def encode_conversations(examples: list[dict[str, str]]) -> list[int]:
    tokens = [BOS_ID]
    for item in examples:
        tokens.extend(encode("<|user|>\n" + item["user"] + "\n<|assistant|>\n"))
        tokens.extend(encode(item["assistant"], add_eos=True))
        tokens.extend(encode("\n"))
    return tokens


def make_batch(
    data: list[int],
    batch_size: int,
    block_size: int,
    device: torch.device,
) -> tuple[torch.Tensor, torch.Tensor]:
    if len(data) <= block_size + 1:
        raise ValueError("Training corpus must contain more tokens than block_size + 1")
    starts = torch.randint(0, len(data) - block_size - 1, (batch_size,))
    x = torch.stack([torch.tensor(data[i : i + block_size], dtype=torch.long) for i in starts])
    y = torch.stack([torch.tensor(data[i + 1 : i + block_size + 1], dtype=torch.long) for i in starts])
    return x.to(device), y.to(device)
