import { createSseParser, type SseEvent } from '../sse';

const parse = (...chunks: string[]) => {
  const events: SseEvent[] = [];
  const parser = createSseParser((e) => events.push(e));
  chunks.forEach((c) => parser.push(c));
  return events;
};

describe('createSseParser', () => {
  it('czyta zdarzenie w formacie Springa (bez spacji po dwukropku)', () => {
    expect(parse('event:now-playing\ndata:{"userId":"u1"}\n\n')).toEqual([
      { event: 'now-playing', data: '{"userId":"u1"}', id: null },
    ]);
  });

  it('pomija komentarze keep-alive i zdarzenia bez danych', () => {
    expect(parse(':keep-alive\n\n', 'event:ping\n\n')).toEqual([]);
  });

  it('składa zdarzenie z kawałków przeciętych w dowolnym miejscu', () => {
    const events = parse('ev', 'ent: now-playing\nda', 'ta: {"a"', ':1}\n', '\n');
    expect(events).toEqual([{ event: 'now-playing', data: '{"a":1}', id: null }]);
  });

  it('obsługuje \\r\\n także rozcięte między kawałkami', () => {
    expect(parse('data: x\r', '\n\r', '\n')).toEqual([{ event: 'message', data: 'x', id: null }]);
  });

  it('łączy wiele linii data i pamięta id', () => {
    expect(parse('id: 7\ndata: a\ndata: b\n\ndata: c\n\n')).toEqual([
      { event: 'message', data: 'a\nb', id: '7' },
      { event: 'message', data: 'c', id: '7' },
    ]);
  });

  it('nie wysyła niedokończonego zdarzenia', () => {
    expect(parse('event: now-playing\ndata: {}\n')).toEqual([]);
  });
});
