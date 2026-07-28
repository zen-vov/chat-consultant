"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import type { Meeting } from "../api/meetings/data";
import ChatWorkspace from "./ChatWorkspace";

type ChatPageClientProps = {
  initialMeetings: Meeting[];
};

export default function ChatPageClient({ initialMeetings }: ChatPageClientProps) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ChatWorkspace initialMeetings={initialMeetings} />
    </QueryClientProvider>
  );
}
