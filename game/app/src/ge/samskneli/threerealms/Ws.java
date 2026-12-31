package ge.samskneli.threerealms;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.Charset;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/* WebSocket (RFC 6455), მხოლოდ ტექსტი. ერთი კლასი ორივე მხარეს ემსახურება: სერვერთან მოსულ კავშირსაც და სტუმრის ზარსაც.
   კითხულობს ის ნაკადი, რომელიც run()-ს გაუშვებს. წერს ცალკე ნაკადი: ერთი ნელი მეგობარი დანარჩენებს არ აყოვნებს. */
final class Ws implements Runnable {
  interface Ear {
    void text(Ws w, String t);

    void gone(Ws w);
  }

  static final Charset UTF = Charset.forName("UTF-8");
  static final int MAX = 16384;
  private static final int HEAP = 4000000;
  private static final byte[] END = new byte[0];
  private static final SecureRandom DICE = new SecureRandom();

  final String id = name(6);
  Object tag;
  private final Socket s;
  private final InputStream in;
  private final boolean mask;
  private final Ear ear;
  private final LinkedBlockingQueue<byte[]> q = new LinkedBlockingQueue<byte[]>();
  private final AtomicInteger load = new AtomicInteger();
  private final AtomicBoolean on = new AtomicBoolean(true);

  Ws(Socket s, InputStream in, boolean client, Ear ear) {
    this.s = s;
    this.in = in;
    this.mask = client;
    this.ear = ear;
    Thread pen = new Thread(new Runnable() {
      @Override public void run() {
        write();
      }
    }, "ws-write");
    pen.setDaemon(true);
    pen.start();
  }

  /* ---- წერა ---- */

  /* აბრუნებს, რამდენი ბაიტი დგას რიგში */
  int send(String t) {
    frame(1, t.getBytes(UTF));
    return load.get();
  }

  private void frame(int op, byte[] p) {
    int n = p.length, h = n < 126 ? 2 : 4;
    if (!on.get() || n > 65535) return;
    byte[] b = new byte[h + (mask ? 4 : 0) + n];
    b[0] = (byte) (128 | op);
    if (n < 126) {
      b[1] = (byte) n;
    } else {
      b[1] = 126;
      b[2] = (byte) (n >> 8);
      b[3] = (byte) n;
    }
    if (mask) {
      byte[] k = new byte[4];
      DICE.nextBytes(k);
      b[1] |= (byte) 128;
      System.arraycopy(k, 0, b, h, 4);
      for (int i = 0; i < n; i++) b[h + 4 + i] = (byte) (p[i] ^ k[i & 3]);
    } else {
      System.arraycopy(p, 0, b, h, n);
    }
    if (load.addAndGet(b.length) > HEAP) {
      kill();
      return;
    }
    q.add(b);
  }

  private void write() {
    try {
      OutputStream out = s.getOutputStream();
      for (byte[] b = q.take(); b != END; b = q.take()) {
        out.write(b);
        load.addAndGet(-b.length);
      }
      out.flush();
      s.shutdownOutput();
      Thread.sleep(1500);
    } catch (IOException e) {
      kill();
    } catch (InterruptedException e) {
      kill();
    } finally {
      shut(s);
    }
  }

  /* ---- კითხვა ---- */
  @Override public void run() {
    ByteArrayOutputStream parts = new ByteArrayOutputStream();
    boolean more = false;
    try {
      DataInputStream d = new DataInputStream(in);
      /* დამშვიდობების მერეც ვკითხულობთ: თუ კითხვა შეწყდა, ჩვენი ბოლო სიტყვა გზაში იკარგება */
      while (true) {
        int a = d.readUnsignedByte(), b = d.readUnsignedByte(), op = a & 15, n = b & 127;
        boolean fin = (a & 128) != 0, m = (b & 128) != 0;
        if ((a & 112) != 0 || m == mask || n == 127) break;
        if (n == 126) n = d.readUnsignedShort();
        if (n > MAX) break;
        byte[] k = new byte[4], p = new byte[n];
        if (m) d.readFully(k);
        d.readFully(p);
        if (m) for (int i = 0; i < n; i++) p[i] ^= k[i & 3];
        if (!on.get()) continue;
        if (op == 8) {
          close();
          continue;
        }
        if (op == 9) {
          frame(10, p);
          continue;
        }
        if (op == 10) continue;
        if (op > 1 || (op == 1) == more) break;
        parts.write(p, 0, n);
        if (parts.size() > MAX) break;
        more = !fin;
        if (more) continue;
        String t = new String(parts.toByteArray(), UTF);
        parts.reset();
        if (t.length() > 0) ear.text(this, t);
      }
    } catch (IOException e) {
      /* კავშირი გაწყდა */
    }
    kill();
  }

  /* ---- ბოლო ---- */

  /* თავაზიანად: რაც უკვე ვთქვით, ჯერ მიდის */
  void close() {
    frame(8, new byte[] {3, (byte) 232});
    if (!on.compareAndSet(true, false)) return;
    q.add(END);
    ear.gone(this);
  }

  void kill() {
    shut(s);
    if (!on.compareAndSet(true, false)) return;
    q.clear();
    q.add(END);
    ear.gone(this);
  }

  static void shut(Socket s) {
    try {
      s.close();
    } catch (IOException e) {
      /* უკვე დახურულია */
    }
  }

  /* ---- ზარი სხვა ტელეფონთან ---- */
  static Ws dial(String host, int port, Ear ear) throws IOException {
    Socket s = new Socket();
    boolean ok = false;
    try {
      s.connect(new InetSocketAddress(host, port), 4000);
      s.setTcpNoDelay(true);
      s.setSoTimeout(6000);
      byte[] r = new byte[16];
      DICE.nextBytes(r);
      String key = base64(r);
      OutputStream out = s.getOutputStream();
      out.write(("GET /online HTTP/1.1\r\nHost: " + host + ":" + port + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + key + "\r\n\r\n").getBytes(UTF));
      out.flush();
      InputStream in = new BufferedInputStream(s.getInputStream(), 16384);
      String h = head(in);
      if (h == null || !h.startsWith("HTTP/1.1 101") || !h.contains(accept(key))) throw new IOException("not a game");
      s.setSoTimeout(40000);
      ok = true;
      return new Ws(s, in, true, ear);
    } finally {
      if (!ok) shut(s);
    }
  }

  /* HTTP-ის თავი ცარიელ სტრიქონამდე; null: მეორე მხარემ დახურა ან რაღაც სხვას ამბობს */
  static String head(InputStream in) throws IOException {
    ByteArrayOutputStream b = new ByteArrayOutputStream(512);
    for (int c, n = 0; (c = in.read()) >= 0; ) {
      b.write(c);
      n = c == '\n' ? n + 1 : c == '\r' ? n : 0;
      if (n == 2) return new String(b.toByteArray(), UTF);
      if (b.size() > 8192) return null;
    }
    return null;
  }

  static String accept(String key) {
    try {
      return base64(MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(UTF)));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }

  static String name(int n) {
    byte[] r = new byte[n];
    DICE.nextBytes(r);
    StringBuilder b = new StringBuilder();
    for (byte v : r) b.append(Character.forDigit(v >> 4 & 15, 16)).append(Character.forDigit(v & 15, 16));
    return b.toString();
  }

  /* java.util.Base64 ძველ Android-ზე არ არის, android.util.Base64 კი ტესტებში */
  static String base64(byte[] d) {
    String abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    StringBuilder b = new StringBuilder();
    for (int i = 0; i < d.length; i += 3) {
      int n = d.length - i, v = (d[i] & 255) << 16 | (n > 1 ? (d[i + 1] & 255) << 8 : 0) | (n > 2 ? d[i + 2] & 255 : 0);
      b.append(abc.charAt(v >> 18)).append(abc.charAt(v >> 12 & 63)).append(n > 1 ? abc.charAt(v >> 6 & 63) : '=').append(n > 2 ? abc.charAt(v & 63) : '=');
    }
    return b.toString();
  }
}
