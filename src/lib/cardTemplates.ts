import type { SosNote } from "./types";
import { uid } from "./types";

/** Ready-made Clue, SOS and Q&A cards. Not copied onto a new talk. */
const TEMPLATES: Array<Omit<SosNote, "id">> = [
{
  title: "Let me rephrase that.",
  text: "I want to make sure I explain it clearly.",
  category: "You Lost Your Train of Thought",
  deck: "sos"
},
{
  title: "Let me come back to the main point.",
  text: "The key takeaway is...",
  category: "You Lost Your Train of Thought",
  deck: "sos"
},
{
  title: "Let's take a step back.",
  text: "Here's the most important thing to remember.",
  category: "You Lost Your Train of Thought",
  deck: "sos"
},
{
  title: "That's a good question.",
  text: "Let me think about the best way to answer it.",
  category: "You Need a Few Seconds to Think",
  deck: "sos"
},
{
  title: "Give me a moment.",
  text: "I want to make sure I answer accurately.",
  category: "You Need a Few Seconds to Think",
  deck: "sos"
},
{
  title: "Let me gather my thoughts.",
  text: "I think there are a couple of important points here.",
  category: "You Need a Few Seconds to Think",
  deck: "sos"
},
{
  title: "I don't have that number with me.",
  text: "I'll verify it and follow up afterward.",
  category: "You Don't Have the Information",
  deck: "sos"
},
{
  title: "I don't want to guess.",
  text: "Let me confirm the details before answering.",
  category: "You Don't Have the Information",
  deck: "sos"
},
{
  title: "I don't have the exact data today.",
  text: "I'll make sure to send it after the meeting.",
  category: "You Don't Have the Information",
  deck: "sos"
},
{
  title: "In the interest of time...",
  text: "Let me focus on the key takeaway.",
  category: "You're Running Out of Time",
  deck: "sos"
},
{
  title: "I'll keep this brief.",
  text: "The most important point is...",
  category: "You're Running Out of Time",
  deck: "sos"
},
{
  title: "To stay on schedule...",
  text: "I'll summarize this section and move on.",
  category: "You're Running Out of Time",
  deck: "sos"
},
{
  title: "It looks like we're having a technical issue.",
  text: "Let's continue while it's being resolved.",
  category: "Technical Issues",
  deck: "sos"
},
{
  title: "While we fix that...",
  text: "Let me explain the main idea without the slide.",
  category: "Technical Issues",
  deck: "sos"
},
{
  title: "No problem.",
  text: "I'll continue from memory, and we'll come back to the visuals.",
  category: "Technical Issues",
  deck: "sos"
},
{
  title: "That's a valid concern.",
  text: "Let me explain how we're approaching it.",
  category: "Difficult or Unexpected Situation",
  deck: "sos"
},
{
  title: "I appreciate you bringing that up.",
  text: "Here's the context behind our decision.",
  category: "Difficult or Unexpected Situation",
  deck: "sos"
},
{
  title: "Let's separate the facts from the assumptions.",
  text: "Here's what we know so far.",
  category: "Difficult or Unexpected Situation",
  deck: "sos"
},
{
  title: "That's a great question.",
  text: "Let me explain how we approached it.",
  category: "When You Know the Answer",
  deck: "qna"
},
{
  title: "From our perspective...",
  text: "Here's what the data tells us.",
  category: "When You Know the Answer",
  deck: "qna"
},
{
  title: "Based on what we've seen...",
  text: "This is the conclusion we reached.",
  category: "When You Know the Answer",
  deck: "qna"
},
{
  title: "Let me think about that for a second.",
  text: "I want to give you an accurate answer.",
  category: "When You Need a Moment to Think",
  deck: "qna"
},
{
  title: "That's an interesting point.",
  text: "Let me take a moment to organize my thoughts.",
  category: "When You Need a Moment to Think",
  deck: "qna"
},
{
  title: "Before I answer...",
  text: "I'd like to add a bit of context first.",
  category: "When You Need a Moment to Think",
  deck: "qna"
},
{
  title: "I don't have that information right now.",
  text: "I'll verify it and follow up afterward.",
  category: "When You Don't Know the Answer",
  deck: "qna"
},
{
  title: "That's a good question.",
  text: "I don't want to speculate, so I'll confirm the details.",
  category: "When You Don't Know the Answer",
  deck: "qna"
},
{
  title: "I can't answer that with confidence today.",
  text: "Let me check and get back to you.",
  category: "When You Don't Know the Answer",
  deck: "qna"
},
{
  title: "I understand the concern.",
  text: "Here's how we're looking at this situation.",
  category: "When the Question Is Challenging",
  deck: "qna"
},
{
  title: "That's a fair point.",
  text: "Let me explain the reasoning behind our decision.",
  category: "When the Question Is Challenging",
  deck: "qna"
},
{
  title: "I can see why you're asking.",
  text: "Here's the context that may help.",
  category: "When the Question Is Challenging",
  deck: "qna"
},
{
  title: "That's related, but...",
  text: "Let me first answer the main question.",
  category: "When You Want to Redirect",
  deck: "qna"
},
{
  title: "Before we go there...",
  text: "I'd like to finish this point because it's important.",
  category: "When You Want to Redirect",
  deck: "qna"
},
{
  title: "We'll definitely come back to that.",
  text: "For now, let's stay focused on this topic.",
  category: "When You Want to Redirect",
  deck: "qna"
},
{
  title: "Does that answer your question?",
  text: "I'm happy to expand if needed.",
  category: "Closing an Answer",
  deck: "qna"
},
{
  title: "Hopefully that provides some context.",
  text: "Let me know if you'd like me to go deeper.",
  category: "Closing an Answer",
  deck: "qna"
},
{
  title: "If you'd like more detail...",
  text: "We can discuss that after the presentation or during the Q&A.",
  category: "Closing an Answer",
  deck: "qna"
},
{
  title: "Start with the Why",
  text: "Explain why this report matters and what business outcome it supports.",
  category: "Opening the Presentation",
  deck: "clue"
},
{
  title: "Set the Agenda",
  text: "Briefly outline what you'll cover so everyone knows what to expect.",
  category: "Opening the Presentation",
  deck: "clue"
},
{
  title: "Create the Context",
  text: "Provide a quick overview of the reporting period and the business context.",
  category: "Opening the Presentation",
  deck: "clue"
},
{
  title: "Big Picture First",
  text: "Start with the overall performance before diving into specific metrics.",
  category: "Presenting Results",
  deck: "clue"
},
{
  title: "Highlight Key Wins",
  text: "Lead with the biggest achievements before discussing the details.",
  category: "Presenting Results",
  deck: "clue"
},
{
  title: "Support with Data",
  text: "Share the key numbers, then explain what they mean for the business.",
  category: "Presenting Results",
  deck: "clue"
},
{
  title: "Bridge to the Next Topic",
  text: "Wrap up the current section in one sentence and smoothly transition to the next.",
  category: "Moving Between Sections",
  deck: "clue"
},
{
  title: "Connect the Story",
  text: "Show how the previous topic naturally leads into the next discussion.",
  category: "Moving Between Sections",
  deck: "clue"
},
{
  title: "Pause and Refocus",
  text: "Briefly summarize before introducing the next key point.",
  category: "Moving Between Sections",
  deck: "clue"
},
{
  title: "Address Challenges",
  text: "Be honest about what didn't work and briefly explain the key lesson learned.",
  category: "Discussing Challenges",
  deck: "clue"
},
{
  title: "Explain the Root Cause",
  text: "Focus on why it happened instead of who was responsible.",
  category: "Discussing Challenges",
  deck: "clue"
},
{
  title: "Share the Learning",
  text: "Turn every challenge into a clear takeaway and improvement opportunity.",
  category: "Discussing Challenges",
  deck: "clue"
},
{
  title: "Focus on Business Impact",
  text: "Connect marketing results to business goals, not just marketing metrics.",
  category: "Looking Ahead",
  deck: "clue"
},
{
  title: "Next Steps",
  text: "Clearly explain the priorities and actions for the next reporting period.",
  category: "Looking Ahead",
  deck: "clue"
},
{
  title: "Future Opportunities",
  text: "Highlight where the biggest growth potential exists moving forward.",
  category: "Looking Ahead",
  deck: "clue"
},
{
  title: "Key Takeaways",
  text: "Summarize the two or three most important messages from the presentation.",
  category: "Closing the Presentation",
  deck: "clue"
},
{
  title: "Strong Closing",
  text: "End with a confident summary, thank the audience, and invite questions.",
  category: "Closing the Presentation",
  deck: "clue"
},
{
  title: "Open for Discussion",
  text: "Encourage feedback, questions, or suggestions for the next steps.",
  category: "Closing the Presentation",
  deck: "clue"
}
];

export function templateNotes(): SosNote[] {
  return TEMPLATES.map((card) => ({ ...card, id: uid() }));
}
