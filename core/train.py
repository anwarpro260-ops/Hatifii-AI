"""Train HATIFII's tiny language model from random initialization."""

from __future__ import annotations

import argparse
import random
from pathlib import Path

import torch

try:
    from .data import encode_conversations, load_conversations, make_batch
    from .model import HatifiiLanguageModel, ModelConfig
except ImportError:
    from data import encode_conversations, load_conversations, make_batch
    from model import HatifiiLanguageModel, ModelConfig


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", default=str(Path(__file__).parent / "data" / "seed_conversations.jsonl"))
    parser.add_argument("--steps", type=int, default=1500)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--learning-rate", type=float, default=3e-4)
    parser.add_argument("--device", default="auto", choices=("auto", "cpu", "cuda", "mps"))
    parser.add_argument("--checkpoint", default=str(Path(__file__).parent / "checkpoints" / "hatifii-core.pt"))
    parser.add_argument("--log-every", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def choose_device(name: str) -> torch.device:
    if name == "auto":
        name = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    if name == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("CUDA was requested but is unavailable")
    if name == "mps" and not torch.backends.mps.is_available():
        raise RuntimeError("MPS was requested but is unavailable")
    return torch.device(name)


def main():
    args = parse_args()
    if args.steps < 1 or args.batch_size < 1:
        raise ValueError("--steps and --batch-size must be positive")
    random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = choose_device(args.device)
    examples = load_conversations(args.data)
    tokens = encode_conversations(examples)
    config = ModelConfig()
    if len(tokens) <= config.block_size + 1:
        raise ValueError("Add more conversation text; corpus is too short for the configured context window")
    model = HatifiiLanguageModel(config).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)
    print(f"Device: {device} | examples: {len(examples)} | byte tokens: {len(tokens)}")
    print(f"Parameters: {sum(p.numel() for p in model.parameters()):,}")
    model.train()
    for step in range(1, args.steps + 1):
        x, y = make_batch(tokens, args.batch_size, config.block_size, device)
        _, loss = model(x, y)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step == 1 or step % args.log_every == 0 or step == args.steps:
            print(f"step {step:5d}/{args.steps} | train loss {loss.item():.4f}")
    checkpoint = Path(args.checkpoint)
    checkpoint.parent.mkdir(parents=True, exist_ok=True)
    torch.save({"model_config": config.to_dict(), "model_state": model.state_dict(), "training": {
        "steps": args.steps, "examples": len(examples), "tokens": len(tokens), "seed": args.seed,
    }}, checkpoint)
    print(f"Saved checkpoint: {checkpoint}")


if __name__ == "__main__":
    main()
