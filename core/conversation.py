"""Conversation context manager that preserves complete turns within the model window."""

from __future__ import annotations

try:
    from .tokenizer import BOS_ID, TURN_END_ID, encode
except ImportError:
    from tokenizer import BOS_ID, TURN_END_ID, encode


class ConversationContext:
    def __init__(self, block_size: int):
        if block_size < 16:
            raise ValueError("block_size must be at least 16 tokens")
        self.block_size = block_size
        self.messages: list[dict[str, str]] = []

    def reset(self) -> None:
        self.messages.clear()

    def add_turn(self, user_text: str, assistant_text: str) -> None:
        if not user_text.strip() or not assistant_text.strip():
            raise ValueError("both user and assistant messages must be non-empty")
        self.messages.append({"role": "user", "content": user_text.strip()})
        self.messages.append({"role": "assistant", "content": assistant_text.strip()})

    @staticmethod
    def _serialize(messages: list[dict[str, str]]) -> list[int]:
        tokens = [BOS_ID]
        for message in messages:
            tokens.extend(encode(f"<|{message['role']}|>\n" + message["content"] + "\n"))
            if message["role"] == "assistant":
                tokens.append(TURN_END_ID)
        return tokens

    def build_prompt(self, current_user_text: str) -> list[int]:
        if not current_user_text.strip():
            raise ValueError("user message must not be empty")
        current = {"role": "user", "content": current_user_text.strip()}
        while True:
            prompt = self._serialize(self.messages + [current]) + encode("<|assistant|>\n")
            if len(prompt) <= self.block_size:
                return prompt
            if len(self.messages) >= 2:
                # Remove one complete oldest user/assistant pair, never half a turn.
                del self.messages[:2]
                continue
            raise ValueError(
                f"This message is too long for the model context ({self.block_size} byte tokens). "
                "Shorten the message and try again."
            )
