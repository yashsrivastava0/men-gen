/*
 * The second yes of a plan that Spec wrote as a build book (docs/api/spec-agent.md): three looks to choose
 * from, offers to take or leave and questions only the person can answer. All of it is text of others: the
 * pages show it as text, and a drawing is only ever loaded as an image.
 */

export interface LookColour {
  /** "ground", "main", "text_on_main", … */
  role: string;
  light: string;
  dark: string;
  /** The person named this colour. */
  yours: boolean;
}

export interface LookChoice {
  number: number;
  name: string;
  /** One sentence about the look. */
  sentence: string;
  colours: LookColour[];
  /** The families of letters it uses, as names. */
  letters: string[];
  /** Address of the drawn main screen, in the light; "" when there is none. */
  drawing: string;
}

export interface Offer {
  id: string;
  title: string;
  what: string;
  why: string;
  costs: string;
  /** Already part of the plan. */
  taken: boolean;
}

export interface OpenPoint {
  id: string;
  question: string;
  options: { text: string; changes: string }[];
  /** What is built until the person says otherwise. */
  standIn: string;
}

export interface SecondYes {
  looks: LookChoice[];
  /** The one we would take. */
  suggested: number;
  /** What the person picked before, 0 for nothing. */
  picked: number;
  /** The screen the looks are drawn on. */
  mainScreen: string;
  inShort: string;
  willBeBuilt: string[];
  differs: string[];
  offers: Offer[];
  points: OpenPoint[];
  answered: { id: string; question: string; answer: string }[];
  /** What the plan could not finish, said plainly. */
  holes: string[];
  /** What the second reader found, changed and left. */
  secondRead: string[];
  researchNote: string;
  /** A practice run: no AI wrote this. */
  practice: boolean;
}
