"use client";
import { useState } from "react";
import { cleanEmail, cleanX } from "@/lib/identity";
import type { Round } from "@/lib/people";
import { post } from "@/lib/post";

type Wrong = { email?: string; x?: string; all?: string };

/** The last step of a round: whose votes are these? */
export function Details({ round, skip, sent }: { round: Round; skip?: () => void; sent: (votes: number, as: string) => void }) {
  const [wrong, setWrong] = useState<Wrong>({}), [busy, setBusy] = useState(false), n = round.done, must = round.ask === "required" && !round.as;
  const title = round.as ? "Change your details" : `${must ? "Submit" : "Link"} your ${n > 1 ? `${n} votes` : "vote"}`;
  return (
    <div className="vote-page">
      <div className="wrap" style={{ minHeight: 520 }}>
        <div className="who">
          <div className="stack" style={{ gap: 14 }}>
            <h1>{title}</h1>
            <p className="lead">{round.as ? `All votes from this browser move from @${round.as} to the details you enter here.` : `Add your email and X username. All votes from this browser are then linked to you${must ? " and count in the ranking" : ""}.`}</p>
          </div>
          <form className="card" noValidate onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget, f = new FormData(form), email = cleanEmail(String(f.get("email"))), x = cleanX(String(f.get("x")));
            const bad: Wrong = { email: email ? undefined : "Enter an email address like name@example.com.", x: x ? undefined : "Enter your X username: up to 15 letters, numbers or underscores." };
            setWrong(bad);
            if (!email || !x) return form.querySelector<HTMLInputElement>(`[name=${email ? "x" : "email"}]`)?.focus();
            setBusy(true);
            try {
              const v = await post<{ votes: number; as: string }>("/api/identity", { email, x });
              sent(v.votes, v.as);
            } catch (err) {
              setWrong({ all: (err as Error).message });
              setBusy(false);
            }
          }}>
            <label className="label">Email<input className="field" type="email" name="email" autoComplete="email" maxLength={254} required aria-invalid={!!wrong.email} aria-describedby={wrong.email ? "email-err" : undefined} />{wrong.email && <span className="err" id="email-err">{wrong.email}</span>}</label>
            <label className="label">X (Twitter) username<input className="field" name="x" placeholder="@username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} required aria-invalid={!!wrong.x} aria-describedby={wrong.x ? "x-err" : undefined} />{wrong.x && <span className="err" id="x-err">{wrong.x}</span>}</label>
            <p className="mut" style={{ fontSize: 15 }}>Only the people who run this site can see these. They are not shown on any public page.</p>
            <div className="tools"><button className="btn primary" disabled={busy}>{busy ? "Sending" : round.as ? "Save details" : must ? `Submit ${n > 1 ? `${n} votes` : "vote"}` : "Link my votes"}</button>{skip && <button type="button" className="btn" disabled={busy} onClick={skip}>{round.as ? "Cancel" : n < round.size ? "Keep voting" : "Skip"}</button>}</div>
            <p role="alert" className="err" hidden={!wrong.all}>{wrong.all}</p>
          </form>
        </div>
      </div>
    </div>
  );
}
