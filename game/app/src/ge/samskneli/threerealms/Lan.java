package ge.samskneli.threerealms;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.Timer;
import java.util.TimerTask;
import java.util.regex.Pattern;

/* ტელეფონი თვითონ არის სერვერი: ერთი კოდით შესულ მეგობრებს ერთმანეთს უკავშირებს და იმავე Wi-Fi-ზე მყოფს თამაშის გვერდსაც აძლევს,
   ამიტომ აპი ყველას არ სჭირდება. ბრძანებები ზუსტად იგივეა, რაც server.js-ში: იქ თუ რამე შეიცვალა, აქაც უნდა შეიცვალოს. */
final class Lan implements Ws.Ear {
  interface Files {
    byte[] read(String path) throws IOException;
  }

  private static final class Game {
    final String code, key;
    final Map<String, Ws> guests = new LinkedHashMap<String, Ws>();
    Ws host;
    int turn;

    Game(String code, String key) {
      this.code = code;
      this.key = key;
    }
  }

  private static final class Who {
    Game g;
    boolean host;
    String lan = "";
  }

  static final int PORT = 8321;
  private static final int GUESTS = 8, LINKS = 60, WAIT = 30000;
  private static final Pattern CODE = Pattern.compile("[a-z2-9]{5}"), PAGE = Pattern.compile("/(index\\.html|sw\\.js|manifest\\.webmanifest|(css|fonts|icons|js)/[\\w./-]+)");
  /* მობილური ინტერნეტი: იქიდან შემოსვლა არავის სჭირდება */
  private static final Pattern CELL = Pattern.compile("(rmnet|ccmni|pdp|ppp|wwan|clat|v4-|tun|ipsec|dummy).*");

  private final Files files;
  private final Map<String, Game> games = new HashMap<String, Game>();
  private final Set<Socket> links = Collections.synchronizedSet(new HashSet<Socket>());
  private final Timer timer = new Timer("lan-timer", true);
  private ServerSocket srv;

  Lan(Files files) {
    this.files = files;
  }

  /* აბრუნებს პორტს. რომელიც პირველი თავისუფალია: 8321-დან ათი, მერე ნებისმიერი */
  int start(int first) throws IOException {
    InetAddress any = InetAddress.getByAddress(new byte[4]);
    for (int i = 0; ; i++) {
      ServerSocket t = new ServerSocket();
      try {
        t.setReuseAddress(true);
        t.bind(new InetSocketAddress(any, i < 10 ? first + i : 0), 50);
        srv = t;
        break;
      } catch (IOException e) {
        t.close();
        if (i >= 10) throw e;
      }
    }
    run("lan-door", new Runnable() {
      @Override public void run() {
        door();
      }
    });
    return srv.getLocalPort();
  }

  int port() {
    return srv.getLocalPort();
  }

  void stop() {
    timer.cancel();
    try {
      srv.close();
    } catch (IOException e) {
      /* უკვე დახურულია */
    }
    List<Socket> all;
    synchronized (links) {
      all = new ArrayList<Socket>(links);
    }
    for (Socket s : all) Ws.shut(s);
  }

  private static void run(String name, Runnable r) {
    Thread t = new Thread(r, name);
    t.setDaemon(true);
    t.start();
  }

  private void door() {
    while (true) {
      final Socket s;
      try {
        s = srv.accept();
      } catch (IOException e) {
        if (srv.isClosed()) return;
        continue;
      }
      if (links.size() >= LINKS || !near(s)) {
        Ws.shut(s);
        continue;
      }
      links.add(s);
      run("lan-link", new Runnable() {
        @Override public void run() {
          try {
            talk(s);
          } catch (IOException e) {
            /* გაწყდა */
          } finally {
            Ws.shut(s);
            links.remove(s);
          }
        }
      });
    }
  }

  /* მხოლოდ იმავე ქსელიდან: ინტერნეტიდან და მობილური ოპერატორის ქსელიდან არა */
  private static boolean near(Socket s) {
    if (s.getInetAddress().isLoopbackAddress()) return true;
    try {
      NetworkInterface n = NetworkInterface.getByInetAddress(s.getLocalAddress());
      return (n == null || !CELL.matcher(n.getName()).matches()) && home(s.getInetAddress());
    } catch (SocketException e) {
      return false;
    }
  }

  static boolean home(InetAddress a) {
    if (a.isSiteLocalAddress() || a.isLinkLocalAddress()) return true;
    byte[] x = a.getAddress();
    for (InterfaceAddress n : nets()) {
      byte[] y = n.getAddress().getAddress();
      int bits = x.length == y.length ? n.getNetworkPrefixLength() : 0, i = 0;
      while (i < bits && ((x[i / 8] ^ y[i / 8]) >> 7 - i % 8 & 1) == 0) i++;
      if (bits > 7 && i == bits) return true;
    }
    return false;
  }

  /* ---- გვერდი ---- */
  private void talk(Socket s) throws IOException {
    s.setTcpNoDelay(true);
    s.setSoTimeout(15000);
    InputStream in = new BufferedInputStream(s.getInputStream(), 16384);
    OutputStream out = s.getOutputStream();
    for (String h; (h = Ws.head(in)) != null; ) {
      String[] line = h.split("\r?\n"), q = line[0].split(" ");
      if (q.length != 3) return;
      Map<String, String> head = new HashMap<String, String>();
      for (int i = 1; i < line.length; i++) {
        int k = line[i].indexOf(':');
        if (k > 0) head.put(line[i].substring(0, k).trim().toLowerCase(Locale.ROOT), line[i].substring(k + 1).trim());
      }
      String path = q[1].split("[?#]")[0];
      if (path.equals("/online") && head.get("sec-websocket-key") != null) {
        online(s, in, out, head);
        return;
      }
      if (!q[0].equals("GET") && !q[0].equals("HEAD")) {
        reply(out, "405 Method Not Allowed", "text/plain", new byte[0], true);
        bye(s, in);
        return;
      }
      if (path.equals("/")) path = "/index.html";
      byte[] b = null;
      /* გვერდი კითხულობს, არის თუ არა აქ სერვერი */
      if (path.equals("/online")) b = "Three Realms".getBytes(Ws.UTF);
      else if (PAGE.matcher(path).matches() && !path.contains("..")) try {
        b = files.read(path.substring(1));
      } catch (IOException e) {
        /* ასეთი ფაილი არ არის */
      }
      if (b == null) reply(out, "404 Not Found", "text/plain", "Not found".getBytes(Ws.UTF), q[0].equals("GET"));
      else reply(out, "200 OK", type(path), b, q[0].equals("GET"));
      if ("close".equalsIgnoreCase(head.get("connection"))) return;
    }
  }

  private static void reply(OutputStream out, String code, String type, byte[] b, boolean body) throws IOException {
    out.write(("HTTP/1.1 " + code + "\r\nContent-Type: " + type + "\r\nContent-Length: " + b.length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\n\r\n").getBytes(Ws.UTF));
    if (body) out.write(b);
    out.flush();
  }

  /* ბოლო პასუხის მერე: წაუკითხავი რამე რომ დარჩეს, დახურვა პასუხსაც წაშლიდა */
  private static void bye(Socket s, InputStream in) throws IOException {
    s.shutdownOutput();
    s.setSoTimeout(1000);
    for (int i = 0; i < 65536 && in.read() >= 0; i++) continue;
  }

  static String type(String path) {
    String e = path.substring(path.lastIndexOf('.') + 1);
    return e.equals("html") ? "text/html; charset=utf-8" : e.equals("css") ? "text/css; charset=utf-8" : e.equals("js") ? "text/javascript; charset=utf-8" : e.equals("woff2") ? "font/woff2" : e.equals("png") ? "image/png" : e.equals("webmanifest") ? "application/manifest+json" : "text/plain; charset=utf-8";
  }

  /* ---- კავშირი ---- */
  private void online(Socket s, InputStream in, OutputStream out, Map<String, String> h) throws IOException {
    String key = h.get("sec-websocket-key"), from = h.get("origin"), host = h.get("host");
    if (!"13".equals(h.get("sec-websocket-version")) || (from != null && !from.replaceFirst("^https?://", "").equals(host))) {
      reply(out, "403 Forbidden", "text/plain", new byte[0], true);
      bye(s, in);
      return;
    }
    out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + Ws.accept(key) + "\r\n\r\n").getBytes(Ws.UTF));
    out.flush();
    s.setSoTimeout(40000);
    Ws w = new Ws(s, in, false, this);
    Who me = new Who();
    if (s.getInetAddress().isLoopbackAddress() && address().length() > 0) me.lan = "http://" + address() + ":" + port() + "/";
    w.tag = me;
    w.run();
  }

  @Override public void text(Ws w, String t) {
    synchronized (games) {
      Who me = (Who) w.tag;
      Game g = me.g;
      char k = t.charAt(0);
      if (k == 'P') w.send("P");
      else if (g == null) first(w, me, t);
      else if (me.host) {
        if (k == 'M') {
          for (Ws q : all(g)) q.send(t);
        } else if (k == 'X') {
          Ws q = g.guests.get(t.substring(1));
          if (q != null) {
            q.send("B");
            q.close();
          }
        } else if (k == 'Q') drop(g);
      } else if (k == 'S') {
        if (g.host != null) g.host.send("S" + w.id + ":" + t.substring(1));
      } else if (k == 'Q') w.close();
    }
  }

  /* ასლი: გაგზავნისას გაწყვეტილი კავშირი სიიდან მაშინვე ქრება */
  private static List<Ws> all(Game g) {
    return new ArrayList<Ws>(g.guests.values());
  }

  private void fail(Ws w, String why) {
    w.send("E" + why);
    w.close();
  }

  private void first(Ws w, Who me, String t) {
    char k = t.charAt(0);
    if (k == 'H') {
      String[] a = t.substring(1).split(":", 2);
      if (a.length < 2 || !CODE.matcher(a[0]).matches() || a[1].length() < 1 || a[1].length() > 64) {
        fail(w, "bad");
        return;
      }
      Game g = games.get(a[0]);
      if (g != null && !g.key.equals(a[1])) {
        fail(w, "taken");
        return;
      }
      if (g == null) {
        g = new Game(a[0], a[1]);
        games.put(g.code, g);
      } else if (g.host != null) {
        Ws old = g.host;
        ((Who) old.tag).g = null;
        old.close();
      }
      g.turn++;
      g.host = w;
      me.g = g;
      me.host = true;
      if (me.lan.length() > 0) w.send("A" + me.lan);
      w.send("O" + w.id);
      for (String id : g.guests.keySet()) w.send("+" + id);
      for (Ws q : all(g)) q.send("U");
    } else if (k == 'J') {
      Game g = games.get(t.substring(1));
      if (g == null || g.guests.size() >= GUESTS) {
        fail(w, g == null ? "nogame" : "full");
        return;
      }
      g.guests.put(w.id, w);
      me.g = g;
      w.send("O" + w.id);
      if (g.host != null) g.host.send("+" + w.id);
    } else fail(w, "bad");
  }

  private void drop(Game g) {
    if (games.get(g.code) != g) return;
    games.remove(g.code);
    if (g.host != null) {
      Who h = (Who) g.host.tag;
      h.g = null;
      h.host = false;
      g.host = null;
    }
    for (Ws q : all(g)) {
      ((Who) q.tag).g = null;
      q.send("B");
      q.close();
    }
  }

  @Override public void gone(Ws w) {
    synchronized (games) {
      Who me = (Who) w.tag;
      final Game g = me.g;
      if (g == null) return;
      me.g = null;
      if (!me.host) {
        g.guests.remove(w.id);
        if (g.host != null) g.host.send("-" + w.id);
        return;
      }
      if (g.host != w) return;
      g.host = null;
      for (Ws q : all(g)) q.send("D");
      final int turn = ++g.turn;
      try {
        timer.schedule(new TimerTask() {
          @Override public void run() {
            synchronized (games) {
              if (g.turn == turn) drop(g);
            }
          }
        }, WAIT);
      } catch (IllegalStateException e) {
        /* სერვერი უკვე გაჩერდა */
      }
    }
  }

  /* ---- მისამართები ---- */

  /* ამ ტელეფონის ქსელები: Wi-Fi და საკუთარი წერტილი წინ */
  static List<InterfaceAddress> nets() {
    List<InterfaceAddress> r = new ArrayList<InterfaceAddress>();
    try {
      for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
        if (!n.isUp() || n.isLoopback() || CELL.matcher(n.getName()).matches()) continue;
        for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getAddress() instanceof Inet4Address) r.add(n.getName().startsWith("wlan") ? 0 : r.size(), a);
      }
    } catch (SocketException e) {
      /* ქსელი ახლა იცვლება */
    }
    return r;
  }

  static String address() {
    List<InterfaceAddress> L = nets();
    return L.isEmpty() ? "" : L.get(0).getAddress().getHostAddress();
  }
}
