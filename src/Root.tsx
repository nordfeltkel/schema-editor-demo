import { useState } from "react";
import App from "./App";
import { Tour } from "./tour/Tour";

const KEY = "schema-editor-full";

/** Phones get the guided tour first; ?tour and ?app force either view. */
function startsWithTour() {
  const q = new URLSearchParams(location.search);
  if (q.has("tour")) return true;
  if (q.has("app")) return false;
  try {
    if (sessionStorage.getItem(KEY)) return false;
  } catch {
    /* storage can be unavailable */
  }
  return matchMedia("(max-width: 699px)").matches;
}

export default function Root() {
  const [tour, setTour] = useState(startsWithTour);
  if (tour)
    return (
      <Tour
        onOpenApp={() => {
          try {
            sessionStorage.setItem(KEY, "1");
          } catch {
            /* fine */
          }
          setTour(false);
          scrollTo(0, 0);
        }}
      />
    );
  return <App />;
}
