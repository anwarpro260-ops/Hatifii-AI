"""Conversation data loading and next-byte batch construction."""

from __future__ import annotations

import json
from pathlib import Path

try:
    from .tokenizer import BOS_ID, EOS_ID, TURN_END_ID, encode
except ImportError:
    from tokenizer import BOS_ID, EOS_ID, TURN_END_ID, encode


def load_conversations(path: str | Path) -> list[dict]:
    examples = []
    with Path(path).open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                item = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_number}: {exc}") from exc

            if isinstance(item.get("messages"), list):
                messages = item["messages"]
            elif isinstance(item.get("user"), str) and isinstance(item.get("assistant"), str):
                messages = [
                    {"role": "user", "content": item["user"]},
                    {"role": "assistant", "content": item["assistant"]},
                ]
            else:
                raise ValueError(f"Line {line_number} needs messages or user/assistant strings")

            normalized = []
            previous_role = None
            for message in messages:
                if not isinstance(message, dict):
                    raise ValueError(f"Line {line_number} contains an invalid message")
                role = message.get("role")
                content = message.get("content")
                if role not in {"user", "assistant"} or not isinstance(content, str) or not content.strip():
                    raise ValueError(f"Line {line_number} messages need user/assistant role and non-empty content")
                if role == previous_role:
                    raise ValueError(f"Line {line_number} must alternate user and assistant messages")
                normalized.append({"role": role, "content": content.strip()})
                previous_role = role
            if not normalized or normalized[0]["role"] != "user" or normalized[-1]["role"] != "assistant":
                raise ValueError(f"Line {line_number} must start with user and end with assistant")
            examples.append({"messages": normalized})

    if not examples:
        raise ValueError("The training corpus is empty")
    return examples


def encode_conversations(examples: list[dict]) -> list[int]:
    tokens = [BOS_ID]
    for example in examples:
        for message in example["messages"]:
            tokens.extend(encode(f"<|{message['role']}|>\n" + message["content"] + "\n"))
            if message["role"] == "assistant":
                tokens.append(TURN_END_ID)
        tokens.append(EOS_ID)
        tokens.extend(encode("\n"))
    return tokens


def make_batch(data: list[int], batch_size: int, block_size: int, device):
    import torch

    if len(data) <= block_size + 1:
        raise ValueError("Training corpus must contain more tokens than block_size + 1")
    starts = torch.randint(0, len(data) - block_size - 1, (batch_size,))
    x = torch.stack([torch.tensor(data[i : i + block_size], dtype=torch.long) for i in starts])
    y = torch.stack([torch.tensor(data[i + 1 : i + block_size + 1], dtype=torch.long) for i in starts])
    return x.to(device), y.to(device)
