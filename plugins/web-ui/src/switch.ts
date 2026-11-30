import { html } from "lit";

export const switchTrack = (on: boolean) =>
  html`<span class=${on ? "cos-switch on" : "cos-switch"} aria-hidden="true"></span>`;
