/** For /dev/complete only: a feature card and a look batch as Compass sends them, with invented content. */

const feature = (id: string, group: string, label: string, description: string, more: object = {}) => ({
  id,
  group,
  label,
  description,
  decision: "first",
  ...more,
});

const sketch = {
  title: "Tools on our street",
  items: ["Cordless drill", "Long ladder", "Hedge trimmer", "Pressure washer", "Wheelbarrow"],
  details: ["At home, house 4", "Lent to Ana", "Free today", "Back on Friday", "Free today"],
  action: "Ask to borrow",
  places: ["Tools", "Requests", "Mine"],
  layout: "list",
};

const palette = (
  name: string,
  ground: string,
  card: string,
  text: string,
  quiet_text: string,
  main: string,
  text_on_main: string,
  second: string,
  text_on_second: string,
) => ({ name, ground, card, text, quiet_text, main, text_on_main, second, text_on_second });

const look = (id: string, look_part: string, question: string, options: object[], more: object = {}) => ({
  id,
  type: "choose_one",
  origin: "look",
  look_part,
  question,
  sketch,
  custom_input: { enabled: true },
  options,
  ...more,
});

export const BATCHES = {
  features: {
    batch_id: "BAT-001",
    groups: [
      {
        id: "G1",
        title: "What it can do",
        cards: [
          {
            id: "Q-001",
            type: "features",
            origin: "features",
            question: "Here is what such an app usually does, and what you named. What goes in?",
            why_we_ask: "Each line becomes screens. Change only what is not right.",
            custom_input: { enabled: true },
            options: [
              feature("f1", "getting_in", "Join with the street code", "Only your street gets in", {
                from_user: true,
              }),
              feature("f2", "own_profile", "Name and house number", "So others know who has what"),
              feature("f3", "main_thing", "List of tools", "Who has each one right now", { from_user: true }),
              feature("f4", "main_thing", "Add a tool with a photo", "Takes a minute"),
              feature("f5", "between_people", "Ask to borrow", "The owner says yes or no"),
              feature("f6", "between_people", "Short messages", "To arrange the handover", {
                decision: "later",
              }),
              feature("f7", "niche", "Ask again after a week", "A polite reminder", { from_user: true }),
              feature("f8", "money", "Pay a deposit", "For expensive tools", { decision: "no" }),
              feature("f9", "messages", "Notice on the phone", "Somebody asks for your tool"),
              feature("f10", "settings_account", "Leave the street", "Your tools go with you"),
              feature("f11", "behind_the_scenes", "Remove a person", "The one who keeps the code"),
            ],
          },
          {
            id: "Q-002",
            type: "choose_one",
            question: "A neighbour keeps a drill for three weeks. What should happen?",
            why_we_ask: "It decides the reminders.",
            custom_input: { enabled: true },
            options: [
              {
                id: "a",
                label: "The app reminds them after a week",
                recommended: true,
                reason: "Friendly and automatic.",
              },
              { id: "b", label: "Only the owner can ask for it back" },
              { id: "c", label: "Everyone sees it is overdue" },
            ],
          },
        ],
      },
    ],
  },
  look: {
    batch_id: "BAT-005",
    groups: [
      {
        id: "G2",
        title: "The look",
        cards: [
          look("Q-010", "style", "Which style?", [
            {
              id: "s1",
              label: "Clear and modern",
              description: "Straight lines, plenty of room",
              look: { round: 1, density: "balanced" },
            },
            {
              id: "s2",
              label: "Warm and soft",
              description: "Very round, calm",
              look: { round: 2, density: "calm" },
            },
            {
              id: "s3",
              label: "Plain and dense",
              description: "More on one screen",
              look: { round: 0, density: "full" },
            },
            {
              id: "s4",
              label: "Dark and quiet",
              description: "For the evening",
              look: { round: 1, dark: true },
            },
          ]),
          look(
            "Q-011",
            "colours",
            "Which colours?",
            [
              {
                id: "p1",
                label: "Garden green",
                look: {
                  colours: palette(
                    "Garden green",
                    "#f3f7f1",
                    "#ffffff",
                    "#142218",
                    "#4b5c50",
                    "#1f6f43",
                    "#ffffff",
                    "#dcebd9",
                    "#142218",
                  ),
                },
              },
              {
                id: "p2",
                label: "Warm brick",
                look: {
                  colours: palette(
                    "Warm brick",
                    "#fbf4ee",
                    "#ffffff",
                    "#2b1a12",
                    "#6b5348",
                    "#a4461f",
                    "#ffffff",
                    "#f3dccd",
                    "#2b1a12",
                  ),
                },
              },
              {
                id: "p3",
                label: "Deep night",
                look: {
                  colours: palette(
                    "Deep night",
                    "#10141c",
                    "#1b2230",
                    "#f2f5fa",
                    "#aab6c8",
                    "#f2b33d",
                    "#1a1202",
                    "#2a3448",
                    "#f2f5fa",
                  ),
                },
              },
              {
                id: "p4",
                label: "Blue morning",
                look: {
                  colours: palette(
                    "Blue morning",
                    "#eef4fb",
                    "#ffffff",
                    "#0f2033",
                    "#47586c",
                    "#1d5fbf",
                    "#ffffff",
                    "#d8e7fa",
                    "#0f2033",
                  ),
                },
              },
            ],
            { more: true },
          ),
          look("Q-012", "main_screen", "How should the main screen show the tools?", [
            { id: "m1", label: "A list", description: "Many at a glance", look: { layout: "list" } },
            { id: "m2", label: "Picture cards", look: { layout: "picture_cards" } },
            { id: "m3", label: "A map of the street", look: { layout: "map" } },
          ]),
          {
            id: "Q-013",
            type: "open_prompt",
            origin: "look",
            look_part: "liked_app",
            question: "An app you like, and what about it?",
            why_we_ask: "You can skip this.",
            custom_input: { enabled: true },
            options: [],
          },
        ],
      },
    ],
  },
};

export const DOCUMENT = `# Shed

The people of one street lend each other tools.

## 4. Features

### F01 Join the street

- Starts: the first screen after opening the app
- **Rule:** only with the street code

| Code | Screen | Purpose |
| --- | --- | --- |
| S01 | Welcome | Say what it is |
| S02 | Code | Type the street code |

> "only our street may be inside"
`;
