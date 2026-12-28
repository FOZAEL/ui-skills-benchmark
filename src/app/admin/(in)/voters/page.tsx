import Link from "next/link";
import { Do } from "@/components/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { asked, listPeople } from "@/lib/people";
import { deletePerson, setVoterRemoved } from "../../actions";

const day = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "");
const ASK = { required: "Votes count once the visitor gives an email and X username.", optional: "Visitors can leave out their email and X username.", off: "Visitors are not asked for their email and X username." };

export default async function Voters() {
  await requireAdmin();
  const people = listPeople(), { votes, browsers } = db().prepare("SELECT COUNT(*) votes, COUNT(DISTINCT voter) browsers FROM votes WHERE pending = 1").get() as { votes: number; browsers: number };
  return (
    <>
      <div className="between"><div><h1>Voters</h1><p className="sub">{ASK[asked()]} <Link href="/admin/settings">Change it in Settings</Link>.</p></div>{people.length > 0 && <a className="btn small" href="/admin/voters.csv">Download as CSV</a>}</div>
      <p className="note">Nobody has checked these details, so a visitor can enter an address or username that is not theirs.{votes > 0 && ` ${votes.toLocaleString("en-US")} ${votes === 1 ? "vote waits" : "votes wait"} for details, from ${browsers.toLocaleString("en-US")} ${browsers === 1 ? "browser" : "browsers"}.`}</p>
      {people.length ? <div className="card scroll"><table className="table" style={{ minWidth: 1040 }}>
        <thead><tr><th scope="col" style={{ width: "17%" }}>X username</th><th scope="col" style={{ width: "25%" }}>Email</th><th scope="col" className="right" style={{ width: "7%" }}>Votes</th><th scope="col" className="right" style={{ width: "9%" }}>Removed</th><th scope="col" className="right" style={{ width: "9%" }}>Browsers</th><th scope="col" style={{ width: "11%" }}>Last vote</th><th scope="col" className="right" style={{ width: "22%" }}>Action</th></tr></thead>
        <tbody>{people.map((p) => <tr key={p.id}>
          <th scope="row"><a className="text" style={{ fontSize: 16 }} href={`https://x.com/${p.x_name}`} target="_blank" rel="noreferrer nofollow">@{p.x_name}</a></th><td style={{ overflowWrap: "anywhere" }}>{p.email}</td>
          <td className="right num">{p.votes}</td><td className="right num">{p.off}</td><td className="right num">{p.browsers}</td><td className="num mut" style={{ whiteSpace: "nowrap" }}>{day(p.last)}</td>
          <td className="right"><span className="slot-acts" style={{ justifyContent: "flex-end" }}>
            <Link className="text" href={`/admin/votes?person=${p.id}`}>See votes</Link>
            {p.off < p.votes ? <Do className="text danger" sure={`Remove all ${p.votes}?`} run={setVoterRemoved.bind(null, "person", String(p.id), true)}>Remove votes</Do> : p.votes > 0 && <Do run={setVoterRemoved.bind(null, "person", String(p.id), false)}>Bring votes back</Do>}
            <Do className="text danger" sure="Delete them, keep the votes?" run={deletePerson.bind(null, p.id)}>Delete details</Do>
          </span></td></tr>)}</tbody>
      </table></div> : <p className="note">No voter has given their details yet.</p>}
    </>
  );
}
