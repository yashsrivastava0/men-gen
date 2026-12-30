/**
 * Sheet and Dialog in the web preview. TrueSheet's web side is another drawer (it drops the test ID, adds its own hidden
 * title and is dragged away), so the preview and the screen tests keep the Modal.
 */
import { Overlay, type SheetProps } from './Overlay';

export type { SheetProps };
export const Sheet = (props: SheetProps) => <Overlay {...props} place="below" />;
export const Dialog = (props: SheetProps) => <Overlay {...props} place="middle" />;
