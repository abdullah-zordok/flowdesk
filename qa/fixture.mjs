import { seed } from "../domain.ts";
import { captureDemo } from "../workspace.ts";
export function fixture() {
  return captureDemo(seed());
}
