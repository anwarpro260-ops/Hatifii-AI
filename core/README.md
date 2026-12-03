# HATIFII Core v0 — our own language-model experiment

This directory is an isolated research prototype. It does not call OpenAI, Gemini, Claude, or any hosted model API.

## What this experiment is

A small decoder-only Transformer language model, implemented with PyTorch and trained from randomly initialized weights on the project's own conversation examples. It learns next-byte prediction from UTF-8 text. The tokenizer is deliberately simple and transparent: every UTF-8 byte is a token, plus four control tokens. A dedicated assistant-turn token ends each reply, while a separate end-of-conversation token closes each training dialogue. This lets the chat loop retain multi-turn context.

This is a genuine from-scratch training experiment, not a pretrained model and not a ChatGPT-level assistant. The starter corpus is tiny, so the first checkpoint is only a proof that the training and generation pipeline works. It will not reliably answer arbitrary questions. Better language ability requires a much larger, carefully licensed corpus, substantial compute, evaluation, and repeated training.

## Run

Python 3.10+ is recommended. From the repository root, install PyTorch for your platform and run:

```bash
python -m pip install -r core/requirements.txt
python core/train.py --steps 1500 --batch-size 16
python core/chat.py --checkpoint core/checkpoints/hatifii-core.pt
python core/evaluate.py --checkpoint core/checkpoints/hatifii-core.pt
```

For a quick CPU smoke test:

```bash
python core/train.py --steps 20 --batch-size 4 --device cpu --checkpoint core/checkpoints/smoke.pt
python core/chat.py --checkpoint core/checkpoints/smoke.pt
```

Training is intended for a PC or GPU host, not a low-memory Android phone. The smoke test checks that the pipeline runs; it is not a quality benchmark.

## Design

1. UTF-8 byte tokenizer — no external tokenizer or pretrained vocabulary.
2. Causal Transformer — random initialization, causal attention, next-token loss.
3. Conversation serialization — explicit user/assistant boundaries, an assistant-turn token, and a separate conversation-end token.
4. Turn-aware conversation manager — preserves recent user/assistant pairs, drops only complete old turns when the context window fills, and supports `/reset`.
5. Sampling — temperature and top-k decoding.
6. Evaluation — a separate small held-out corpus reports next-byte loss/perplexity. Human review is still required to judge whether answers are useful, coherent, and correct.

## Important next research gate

Do not connect this model to the main app or replace the existing backend until it passes a repeatable evaluation set. First grow and clean the dataset, add held-out evaluation, measure response quality, then compare checkpoints. Preserve user privacy and only train on data we own or are allowed to use.

## Research references

These are learning references for building and evaluating our own model; HATIFII Core does not import their weights or call their services.

- [Stanford CS336: Language Modeling from Scratch](https://cs336.stanford.edu/) — covers data collection and cleaning, Transformer construction, training, evaluation, and later alignment. Its stated prerequisites include Python, deep learning, and GPU/systems experience.
- [Andrej Karpathy's build-nanogpt](https://github.com/karpathy/build-nanogpt) — a step-by-step educational implementation that starts from an empty file and builds a GPT-style model. It explicitly distinguishes base language-model pretraining from chat fine-tuning.

The current HATIFII prototype is deliberately much smaller than the models discussed in these references. Its byte tokenizer, tiny corpus, short context, and small network are starting points for experiments only.
