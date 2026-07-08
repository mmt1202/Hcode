import { useMemo, useReducer } from "react";
import { createInitialThreadState, reduceThreadEvent } from "./threadReducer";
import type { ThreadEvent, ThreadState } from "./threadTypes";

export function useThreadController(seed?: ThreadState) {
  const initialState = useMemo(
    () => seed ?? createInitialThreadState("local-thread"),
    [seed],
  );
  const [state, dispatch] = useReducer(reduceThreadEvent, initialState);

  return {
    dispatchEvent(event: ThreadEvent) {
      dispatch(event);
    },
    state,
  };
}
