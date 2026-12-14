---
title: "WhatsApp, RCS or iMessage: Which Channel to Build First for AI Agents"
date: 2026-12-14
excerpt: "A comparison of WhatsApp, RCS and Apple Messages for Business for AI agent use: onboarding, sender approval, pricing and limits from public docs, scored and ranked into a build order."
published: true
download: "/files/messaging-channels-for-ai-agents.xlsx"
downloadLabel: "Download the comparison sheet (.xlsx)"
---

_Prepared by Taahirah Denmark  |  December 14, 2026  |  v1.0_

> Independent research exercise. Everything here comes from public developer and policy docs read on December 14, 2026. Messaging platforms change pricing and policy often, so treat each fact as true on that date and check the source before you rely on it.

## The question

If I'm adding messaging channels to an AI agent product, which one do I support first? The three that keep coming up are WhatsApp, RCS and iMessage. They look similar from the user's side. From the builder's side they are very different products, with different gatekeepers, different bills and different rules about what a bot is allowed to do.

I compared them on four things:

- **Onboarding:** how a business gets on the channel at all.
- **Sender approval:** who has to approve the brand or the sender, and how often.
- **Pricing:** what gets billed, and who sets the price.
- **Agent limits:** opt-in rules, who can start a conversation, messaging windows, template rules and any policy on bots or AI.

One note on iMessage before anything else. Apple publishes no API for running an agent on a personal iMessage account. The only sanctioned business route is Apple Messages for Business, so that is what I compared.

## Comparison sheet

| | WhatsApp Business Platform (Cloud API) | RCS for Business (RBM) | Apple Messages for Business |
| --- | --- | --- | --- |
| **Onboarding** | Self-serve. Create a Meta app with the WhatsApp use case, pick or create a business portfolio, connect a WhatsApp Business account and send test messages from the API Setup panel. | Apply through Google's partner interest form; Google contacts you if you qualify. Then build the agent in the RCS for Business Developer Console. | Register in Apple Business Register and select an Apple-approved Messaging Service Provider (MSP). Becoming an MSP yourself is a separate, carefully reviewed application. |
| **Sender approval** | Business verification lifts the outbound cap past the 250 starting limit. Message templates are reviewed and can be paused or rejected at any time. | Brand verification by an authorized brand contact, then launch approval per carrier. Google-managed launches take 1 to 3 business days, but only after the agent has launched on at least one carrier-managed network in the same country. Some carriers need a direct contract. | Apple approval of the business, then an Experience Review (1 to 2 weeks) that signs off on automated flows before go-live. |
| **Pricing model** | Per message (since July 1, 2025). Templates are charged by category (marketing, utility, authentication) and country. Since October 1, 2026, service replies are charged per message too. Meta Business Agent is billed per token. | Set by carriers. Outside the US: per message, or per 24-hour conversation for conversational agents. In the US: per segment or flat rich-media rate, or one session charge once a 24-hour exchange qualifies. User replies can be billable. | Apple registration is free. The real cost is the MSP platform plus a staffed live-agent team. MSP pricing is not public. |
| **Who can start a chat** | The business can, but only with an approved template outside the 24-hour customer service window. | The business can message opted-in users (A2P), and users can start chats from entry points (P2A). | Only the customer. Messaging someone's phone number does not open a Messages for Business chat. |
| **Opt-in** | Required. The opt-in must name the business and say the person is agreeing to hear from it. | STOP and equivalent keywords required in every supported language. Describing your opt-in method is optional at launch. | Customer starts the chat. Push notifications need separate permission and a clear way to opt out. |
| **Messaging window** | Free-form (non-template) messages only inside a 24-hour window after the user's last message. | No reply window. The 24-hour window only affects billing (conversation or session grouping). | Respond only to active conversations. |
| **Bots and AI** | Automation allowed in the 24-hour window if there is a prompt, clear escalation path to a human or other support. Since January 15, 2026, general-purpose AI assistants from AI providers are only allowed where Meta is legally required to allow them. | No AI-specific rules found in the launch docs. Launch review checks that the agent's behavior matches its declared use case. | A blend of bots and live agents is recommended; escalation to a human is mandatory. Apple will not approve a deployment that uses virtual agents only. |
| **Volume limits** | Unique users you can message first per rolling 24 hours, shared across the portfolio: starts at 250, then 2,000, 10,000, 100,000 and unlimited, scaling with quality. | Reach is limited to RCS-capable users on the carriers you're approved on. | Reach is limited to Apple devices (iOS 11.3 or macOS 10.13.4 and later) whose owners tap one of your entry points. |

## Scoring

I scored each channel from 1 to 5 on three things. Higher is always better for the builder.

- **Setup friction (5 = easiest):** how fast a small team can go from nothing to messaging real users, and how many outside approvals stand in the way.
- **Cost (5 = cheapest and most predictable):** what you pay per conversation and whether the price is public.
- **Agent fit (5 = best fit):** whether an agent can hold a real back-and-forth, start conversations when it needs to and run without a human on every chat.

Agent fit counts double, because a channel that's cheap and easy to join is still a bad first pick if the agent can't do its job there. The maximum score is 20.

| Channel | Setup friction | Cost | Agent fit (x2) | Total / 20 |
| --- | --- | --- | --- | --- |
| WhatsApp | 4 | 3 | 4 (8) | **15** |
| RCS | 2 | 3 | 3 (6) | **11** |
| Apple Messages for Business | 1 | 2 | 1 (2) | **5** |

**WhatsApp.** Friction is a 4 because I can send test messages the same day with no one's sign-off; verification and template review only matter once I scale. Cost is a 3: rates are published per country, but since October 2026 service replies are charged per message, so a chatty agent now costs real money. Agent fit is a 4: the 24-hour window is made for a reply-driven agent and automation is allowed with an escalation path. It loses a point because outbound starts must go through templates and general-purpose AI assistants are restricted.

**RCS.** Friction is a 2 because you can't start until Google accepts you as a partner, then each carrier approves the launch, and some want a contract. In each country, the first launch has to be on a carrier-managed network before the faster Google-managed carriers open up. Cost is a 3: conversation and session billing suit agent chats, but carriers set the rates and user replies can be billed. Agent fit is a 3: rich cards and suggested replies are great for guided flows and the business can start chats, but reach depends on carrier support and device settings.

**Apple Messages for Business.** Friction is a 1: an approved MSP, an Experience Review and flows for your top 20 contact reasons all come before launch. Cost is a 2: Apple charges nothing, but you're paying for an MSP and a live-agent team staffed during business hours. Agent fit is a 1: the customer has to start every chat, a human must always be reachable, and an agent-only deployment won't be approved.

## Build order

1. **WhatsApp first.** Self-serve onboarding, a reply window that fits how agents work, and a clear automation policy, so I can ship and learn the fastest.
2. **RCS second.** Rich, carrier-native messaging with business-initiated reach, worth the partner and carrier approvals once the agent core is proven on WhatsApp.
3. **Apple Messages for Business third.** Only once there's a human support team to pair with the agent, since Apple requires live agents and customer-started chats.

## What I couldn't pin down

- **Exact rates.** WhatsApp publishes rate cards by country; I compared the model, not the numbers. RCS rates are set by each carrier and aren't in Google's docs. MSP pricing for Apple Messages for Business isn't public.
- **Carrier-managed RCS timelines.** Google gives 1 to 3 business days for its own launches. Carrier-managed launches have their own criteria and no published timeline.
- **WhatsApp display name review and throughput.** The pages I read didn't cover display name approval or messages-per-second limits.
- **Apple and business-started messages.** Apple's docs say customers start chats and notifications need opt-in. They don't spell out what a business can send after a chat goes quiet.

## Sources

All read December 14, 2026.

**WhatsApp (Meta)**

- [Pricing on the WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [Pricing for non-template messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages/)
- [Pricing for AI Providers](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers)
- [Messaging limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits)
- [Get opt-in for WhatsApp](https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in)
- [WhatsApp Business Messaging Policy](https://whatsappbusiness.com/policy/)
- [WhatsApp Cloud API: Get started](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started)

**RCS for Business (Google)**

- [Register as a partner](https://developers.google.com/business-communications/rcs-business-messaging/guides/get-started/register-partner)
- [Verify and launch your agent](https://developers.google.com/business-communications/rcs-business-messaging/guides/launch)
- [Brand verification](https://developers.google.com/business-communications/rcs-business-messaging/guides/launch/brand-verification)
- [Launch approval](https://developers.google.com/business-communications/rcs-business-messaging/guides/launch/launch-approval)
- [Standard billing FAQ](https://developers.google.com/business-communications/rcs-business-messaging/carriers/billing/rbm-billing-faq)
- [US billing FAQ](https://developers.google.com/business-communications/rcs-business-messaging/carriers/billing/us-billing-faq)

**Apple Messages for Business**

- [Messages for Business documentation](https://register.apple.com/resources/messages/messaging-documentation)
- [Onboarding with Apple Messages for Business](https://register.apple.com/resources/messages/messaging-documentation/end-to-end)
- [Messages for Business FAQ](https://register.apple.com/resources/messages/messaging-documentation/faq)
- [MSP onboarding](https://register.apple.com/resources/messages/msp-onboarding/)
