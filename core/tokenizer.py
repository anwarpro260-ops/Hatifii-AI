"""Minimal UTF-8 byte tokenizer for the HATIFII from-scratch experiment."""

PAD_ID = 0
BOS_ID = 1
EOS_ID = 2
BYTE_OFFSET = 3
VOCAB_SIZE = 259


def encode(text: str, add_bos: bool = False, add_eos: bool = False) -> list[int]:
    if not isinstance(text, str):
        raise TypeError("text must be a string")
    ids = [byte + BYTE_OFFSET for byte in text.encode("utf-8")]
    if add_bos:
        ids.insert(0, BOS_ID)
    if add_eos:
        ids.append(EOS_ID)
    return ids


def decode(ids: list[int]) -> str:
    raw = bytearray()
    for token_id in ids:
        if BYTE_OFFSET <= int(token_id) < VOCAB_SIZE:
            raw.append(int(token_id) - BYTE_OFFSET)
    return raw.decode("utf-8", errors="replace")
