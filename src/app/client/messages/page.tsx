'use client';

import { SupportChatBox } from '@/components/messaging/SupportChatBox';

export default function ClientMessagesPage() {
  return (
    <SupportChatBox
      title="AmazoPrint Concierge"
      subtitle="Direct support for your orders, prints & artwork"
      emptySubtitle="Ask about order status, custom print specifications, pricing, or artwork adjustments."
      accent="blue"
    />
  );
}
