# HATIFII Core v0 — our own language-model experiment

This directory is an isolated research prototype. It does not call OpenAI, Gemini, Claude, or any hosted model API.

## What this experiment is

A small decoder-only Transformer language model, implemented with PyTorch and trained from randomly initialized weights on the project's own conversation examples. It learns next-byte prediction from UTF-8 text. The tokenizer is deliberately simple and transparent: every UTF-8 byte is a token, plus four control tokens. A dedicated assistant-turn token ends each reply, while a separate end-of-conversation token closes each training dialogue. This lets the chat loop retain multi-turn context.

This is a genuine from-scratch training experiment, not a pretrained model and not a ChatGPT-level assistant. The starter corpus is tiny, so the first checkpoint is only a proof that the training and generation pipeline works. It will not reliably answer arbitrary questions. Better language ability requires a much larger, carefully licensed corpus, substantial compute, evaluation, and repeated training.

## Run

Python 3.10+ is recommended. Install PyTorch for your platform, then:

```bash
python -m pip install -r requirements.txt
python train.py --steps 1500 --batch-size 16
python chat.py --checkpoint checkpoints/hatifii-core.pt
python evaluate.py --checkpoint checkpoints/hatifii-core.pt
```

For a quick CPU smoke test:

```bash
python train.py --steps 20 --batch-size 4 --device cpu --checkpoint checkpoints/smoke.pt
python chat.py --checkpoint checkpoints/smoke.pt
```

Training is intended for a PC or GPU host, not a low-memory Android phone. The smoke test checks that the pipeline runs; it is not a quality benchmark.

## Design

1. UTF-8 byte tokenizer — no external tokenizer or pretrained vocabulary.
2. Causal Transformer — random initialization, causal attention, next-token loss.
3. Conversation serialization — explicit user/assistant boundaries, an assistant-turn token, and a separate conversation-end token.
4. Turn-aware conversation manager — preserves recent user/assistant pairs, drops only complete old turns when the context window fills, and supports `/reset`.
4. Sampling — temperature and top-k decoding.
5. Evaluation — held-out prompts and human review should be added as the dataset grows.

## Important next research gate

Do not connect this model to the main app or replace the existing backend until it passes a repeatable evaluation set. First grow and clean the dataset, add held-out evaluation, measure response quality, then compare checkpoints. Preserve user privacy and only train on data we own or are allowed to use.
