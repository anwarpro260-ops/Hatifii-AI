"""Interactive terminal chat with a locally trained HATIFII checkpoint."""

from __future__ import annotations

import argparse
from pathlib import Path

import torch

try:
    from .conversation import ConversationContext
    from .model import HatifiiLanguageModel, ModelConfig
    from .tokenizer import TURN_END_ID, decode
except ImportError:
    from conversation import ConversationContext
    from model import HatifiiLanguageModel, ModelConfig
    from tokenizer import TURN_END_ID, decode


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

    context = ConversationContext(config.block_size)
    print("HATIFII Core v0 — local experimental model. Type /quit to exit.")
    print("This tiny starter model is a training demo, not a capable general assistant.")
    print("Conversation context stays active until /reset or the context window is full.")
    while True:
        try:
            user_text = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nBye.")
            break
        if user_text.lower() in {"/quit", "/exit"}:
            break
        if user_text.lower() == "/reset":
            context.reset()
            print("HATIFII: Conversation reset.")
            continue
        if not user_text:
            continue

        try:
            prompt_ids = context.build_prompt(user_text)
        except ValueError as exc:
            print("\nHATIFII:", exc)
            continue
        input_tensor = torch.tensor([prompt_ids], dtype=torch.long, device=device)
        generated = model.generate(input_tensor, max_new_tokens=args.max_new_tokens, temperature=args.temperature, eos_id=TURN_END_ID)
        new_tokens = generated[0, len(prompt_ids):].tolist()
        answer_ids = []
        for token_id in new_tokens:
            if token_id == TURN_END_ID:
                break
            answer_ids.append(token_id)
        answer = decode(answer_ids).strip()
        if answer:
            context.add_turn(user_text, answer)
        print("\nHATIFII:", answer or "(no text generated)")


if __name__ == "__main__":
    main()
