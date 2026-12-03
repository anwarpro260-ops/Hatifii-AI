"""Measure held-out next-byte loss for a trained HATIFII checkpoint.

This is a language-model metric, not a guarantee of useful or factual answers.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import torch
import torch.nn.functional as F

try:
    from .data import encode_conversations, load_conversations
    from .model import HatifiiLanguageModel, ModelConfig
except ImportError:
    from data import encode_conversations, load_conversations
    from model import HatifiiLanguageModel, ModelConfig


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", default=str(Path(__file__).parent / "checkpoints" / "hatifii-core.pt"))
    parser.add_argument("--data", default=str(Path(__file__).parent / "data" / "evaluation.jsonl"))
    parser.add_argument("--device", default="auto", choices=("auto", "cpu", "cuda", "mps"))
    args = parser.parse_args()

    name = args.device
    if name == "auto":
        name = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    device = torch.device(name)
    payload = torch.load(args.checkpoint, map_location=device, weights_only=False)
    config = ModelConfig(**payload["model_config"])
    model = HatifiiLanguageModel(config).to(device)
    model.load_state_dict(payload["model_state"])
    model.eval()

    examples = load_conversations(args.data)
    tokens = encode_conversations(examples)
    total_loss = 0.0
    total_tokens = 0
    with torch.no_grad():
        for start in range(0, len(tokens) - 1, config.block_size):
            end = min(start + config.block_size, len(tokens) - 1)
            x_values = tokens[start:end]
            y_values = tokens[start + 1 : end + 1]
            if not x_values:
                continue
            x = torch.tensor([x_values], dtype=torch.long, device=device)
            y = torch.tensor(y_values, dtype=torch.long, device=device)
            logits, _ = model(x)
            loss = F.cross_entropy(logits[0], y, reduction="sum")
            total_loss += float(loss.item())
            total_tokens += len(y_values)

    average = total_loss / max(total_tokens, 1)
    perplexity = math.exp(min(average, 20))
    print(f"Evaluation examples: {len(examples)}")
    print(f"Evaluation byte tokens: {total_tokens}")
    print(f"Mean next-byte loss: {average:.4f}")
    print(f"Byte perplexity: {perplexity:.2f}")
    print("Reminder: lower loss means better next-byte prediction, not necessarily better conversation quality.")


if __name__ == "__main__":
    main()
