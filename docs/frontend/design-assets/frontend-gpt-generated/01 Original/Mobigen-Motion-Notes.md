# Mobigen · Summer meadow interaction study

The first screen shows an example of a restaurant app. Click the prompt to try the layout change, or choose **Build my app** directly. Both routes lead to the same plan. The example is a local simulation of the flow and does not use an AI service or handle payments.

## What changed and why

- **Direction.** The old petals curled off the phone at the photo, summary and payment button. That made the phone look like the source of the wind. Here the loose petals move with the meadow. All three app elements appear inside the display.
- **Continuity.** The same phone glides left and grows as the input rises to the right. It stays on the left for planning, building and testing, so the eye can follow the result without looking for a new screen.
- **Consent.** An editable plan comes first. While it waits for approval, the phone shows where the preview will appear. The visitor can change the idea, add bill splitting or choose to show the order total.
- **Feedback.** On approval, each step on the right corresponds to a change inside the phone. The finished preview accepts taps. Choose **Add bill splitting**, then tap **Split bill** on the phone to test the change.
- **Readability.** The cloud bank stays near the edge. The phone and text settle into place before the user reviews the plan. Reduced motion settings skip the glide and drifting petals.

## Timing in the 15.5 second walkthrough

| Time | What the visitor sees |
| --- | --- |
| 0–1.45 s | The restaurant example, a partial idea and the coral action. |
| 1.45–2.26 s | The phone moves to the left. The input moves up and right. |
| 2.26–4.26 s | The visitor finishes the idea and chooses Build my app. |
| 4.26–7.23 s | The panel opens into a three step plan and waits for approval. |
| 7.23–10.55 s | The dish photo, summary and payment controls appear in step with the plan. |
| 10.55–15.5 s | The visitor adds bill splitting and tries a two person split in the preview. |

The interactive version waits for a click at each decision. The walkthrough uses compressed example timings. Actual app generation may take longer.

## Builder research

[FlutterFlow Studio](https://docs.flutterflow.io/concepts/ai-agent/) docks its AI agent on the right by default and makes room for testing beside it. This supports keeping the conversation and the app visible together.

[Bubble AI App Generator](https://bubble.io/ai-solutions/ai-app-generator) lets a user adjust the plan and then refine a preview beside its agent. That pattern fits the move from a single text field to a workspace.

[Replit’s planning and testing guide](https://docs.replit.com/learn/build-with-agent) describes an explicit plan review before implementation and testing the result in Preview. Mobigen makes the review step mandatory to honor its own approval message.

## Prototype boundaries

The demo uses a sample table order. Try “Change to Table 7”, “Show the total”, “Add bill splitting” or “Use navy buttons”. You can also attach a local photo for the dish. The platform switch changes the example device. The demo does not create native apps, run a microphone, sign in, or save changes after the page closes.

## Image assets

The built-in image generation tool supplied both photographs. The interface and motion are rendered in the local HTML file. The original Summer Meadow homepage served as the reference for the background.

### Background prompt

Create a pristine production background plate ONLY for the existing summer meadow scene in the attached picture. Restore this exact photo as if every single piece of UI was lifted off and the missing background expertly filled in. Wide landscape 16:9 full bleed, ultra high detail. Absolutely NO letters, NO website elements, NO menu, NO logo, NO smartphone, NO floating loose petals, NO glass boxes or white strokes. Remove them completely. Only a real photograph remains. Keep the original camera angle, the original tiny distant person on the lower right looking upward, those beautifully detailed and irregular pink white and orange poppies, long grasses and cosmos reaching over us from lower left and right, all the taller stems leaning to the right. Keep the two extreme foreground flowers out of focus in lower corners. Natural film color. A fresh summer wind. Light shining through petal veins from the left. Breathtaking real 24mm photograph from ground level looking up. Rich cool deep azure blue overhead and central open sky, softer cerulean below. Add more sculptural cloud volume to the sky: a beautifully sunlit soft cumulus bank towers inward from the right, building up to about one quarter of the picture height from the top on that side and spreading into the mid-right with beautiful wisps. Another small tuft of cloud visible over the flowers along the left. Keep the central upper sky deep clear open blue. The meadow continues as lush darker green grass all across bottom 23 percent. No text, no device, no food anywhere, no graphic elements.

### Food photograph prompt

One real premium restaurant food photograph for a menu, horizontal 4:3. An elegant handmade white ceramic shallow pasta bowl with thin dark brown rim holding one delicious nest of fresh golden pappardelle al pomodoro, juicy sweet red roasted cherry tomatoes, delicate shavings of pecorino, a few shiny fresh green basil leaves on top, naturally tossed, glistening olive oil. Intimate 45 degree view slightly above the food, plate fills frame, pasta hero centered with negative space only around edges for cropping. Background dark wood table and softly out of focus small hint of olive green linen. A splash of warm late afternoon sun falls in from upper left through a window on the plated pasta casting crisp light across it. Very appetizing, understated warm editorial photography, realistic color, shallow depth of field. No text, hands, labels, illustrations, frames, decoration or UI.
