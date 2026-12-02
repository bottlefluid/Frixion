-- Frixion: expression indexes so loading newest & older messages in large chats uses an index scan instead of sorting every message in the conversation.
create index if not exists dm_messages_conv_created_idx
  on public.dm_messages (conv_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists group_messages_conv_created_idx
  on public.group_messages (conv_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists channel_messages_chan_created_idx
  on public.channel_messages (server_id, channel_id, (data #> '{createdAt}'::text[]) desc, id desc);
create index if not exists thread_messages_thread_created_idx
  on public.thread_messages (server_id, thread_id, (data #> '{createdAt}'::text[]) desc, id desc);
