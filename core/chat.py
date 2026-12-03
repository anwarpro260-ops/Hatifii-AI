"""Interactive terminal chat with a locally trained HATIFII checkpoint."""

from __future__ import annotations

import argparse
from pathlib import Path

import torch

try:
    from .model import HatifiiLanguageModel, ModelConfig
    from .tokenizer import BOS_ID, encode, decode
except ImportError:
    from model import HatifiiLanguageModel, ModelConfig
    from tokenizer import BOS_ID, encode, decode


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", default=str(Path(__file__).parent / "checkpoints" / "hatifii-core.pt"))
    parser.add_argument("--device", default="auto", choices=("auto", "cpu", "cuda", "mps"))
    parser.add_argument("--max-new-tokens", type=int, default=320)
    parser.add_argument("--temperature", type=float, default=0.7)
    return parser.parse_args()


def main():
    args = parse_args()
    device_name = args.device
    if device_name == "auto":
        device_name = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    device = torch.device(device_name)
    payload = torch.load(args.checkpoint, map_location=device, weights_only=False)
    config = ModelConfig(**payload["model_config"])
    model = HatifiiLanguageModel(config).to(device)
    model.load_state_dict(payload["model_state"])
    model.eval()
    print("HATIFII Core v0 — local experimental model. Type /quit to exit.")
    print("Note: a tiny starter model is only a training demo, not a capable general assistant.")
    while True:
        try:
            user_text = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nBye.")
            break
        if user_text.lower() in {"/quit", "/exit"}:
            break
        if not user_text:
            continue
        prompt = "<|user|>\n" + user_text + "\n<|assistant|>\n"
        prompt_ids = [BOS_ID] + encode(prompt)
        input_tensor = torch.tensor([prompt_ids], dtype=torch.long, device=device)
        generated = model.generate(input_tensor, max_new_tokens=args.max_new_tokens, temperature=args.temperature)
        new_tokens = generated[0, len(prompt_ids):].tolist()
        print("\nHATIFII:", decode(new_tokens).strip())


if __name__ == "__main__":
    main()
