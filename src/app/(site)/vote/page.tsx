import type { Metadata } from "next";
import { Vote } from "@/components/vote";

export const metadata: Metadata = { title: "Vote on a pair" };
export default function VotePage() {
  return <Vote />;
}
