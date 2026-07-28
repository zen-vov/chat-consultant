import { getMeetings } from "../api/meetings/data";
import ChatPageClient from "./ChatPageClient";

export default async function ChatPage() {
  const meetings = await getMeetings();

  return <ChatPageClient initialMeetings={meetings} />;
}
