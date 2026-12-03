import unittest

from core.conversation import ConversationContext
from core.tokenizer import BOS_ID, TURN_END_ID, encode


class ConversationContextTests(unittest.TestCase):
    def test_prompt_contains_previous_turn_and_current_question(self):
        context = ConversationContext(block_size=256)
        context.add_turn("My name is Sam.", "Nice to meet you, Sam.")
        prompt = context.build_prompt("What is my name?")
        self.assertEqual(prompt[0], BOS_ID)
        self.assertIn(TURN_END_ID, prompt)
        self.assertIn(encode("My name is Sam." )[0], prompt)
        self.assertIn(encode("What is my name?")[0], prompt)

    def test_context_drops_oldest_complete_turn(self):
        context = ConversationContext(block_size=100)
        context.add_turn("old user " * 4, "old answer " * 4)
        context.add_turn("recent user", "recent answer")
        prompt = context.build_prompt("current question")
        self.assertNotIn(encode("old user")[0], prompt)
        self.assertIn(encode("recent user")[0], prompt)
        self.assertIn(encode("current question")[0], prompt)

    def test_reset_clears_context(self):
        context = ConversationContext(block_size=128)
        context.add_turn("remember this", "I will.")
        context.reset()
        self.assertEqual(context.messages, [])


if __name__ == "__main__":
    unittest.main()
