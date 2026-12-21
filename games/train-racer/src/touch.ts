const fingers = new Map<number, HTMLButtonElement>();
export const mobile =
  matchMedia("(any-pointer: coarse)").matches || navigator.maxTouchPoints > 0;
document.body.classList.toggle("mobile", mobile);
export function held(code: string) {
  for (const button of fingers.values())
    if (button.dataset.key === code) return true;
  return false;
}
export function releaseAll() {
  for (const button of fingers.values()) button.classList.remove("pressed");
  fingers.clear();
}
export function controls(action: (key: string) => void) {
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "#pad button",
  )) {
    const key = button.dataset.key!;
    button.oncontextmenu = (e) => e.preventDefault();
    button.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, button);
      button.classList.add("pressed");
      action(key);
    };
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        (e) => {
          fingers.delete(e.pointerId);
          if (!held(key)) button.classList.remove("pressed");
        };
  }
}
