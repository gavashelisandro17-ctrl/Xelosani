package ge.samskneli.threerealms;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.SocketAddress;
import java.util.ArrayList;
import java.util.List;

/* ახლომახლო თამაშები იმავე Wi-Fi-ზე. მეძებარი წამში ერთხელ კითხულობს „ვინ არის აქ?“, მასპინძელი პირდაპირ პასუხობს
   და თვითონაც იძახის „აქ ვარ“: ზოგი როუტერი ერთს კარგავს, ზოგი მეორეს. */
final class Air {
  interface Ear {
    void found(String ip, String card);
  }

  static final int PORT = 8322;
  private static final String ASK = "TR1?", HERE = "TR1!";
  private final Ear ear;
  private final int port;
  private DatagramSocket s;
  private volatile String card = "";
  private volatile boolean look;

  Air(Ear ear, int port) {
    this.ear = ear;
    this.port = port;
  }

  synchronized void card(String c) {
    card = c;
    turn();
  }

  synchronized void look(boolean on) {
    look = on;
    turn();
  }

  private boolean hosting() {
    return card.length() > 0;
  }

  boolean on() {
    return look || hosting();
  }

  private void turn() {
    if (!on()) {
      if (s != null) s.close();
      s = null;
      return;
    }
    if (s != null) return;
    try {
      s = new DatagramSocket(null);
      s.setReuseAddress(true);
      s.setBroadcast(true);
      s.bind(new InetSocketAddress(InetAddress.getByAddress(new byte[4]), port));
    } catch (IOException e) {
      if (s != null) s.close();
      s = null;
      return;
    }
    final DatagramSocket me = s;
    go(new Runnable() {
      @Override public void run() {
        hear(me);
      }
    }, "air-hear");
    go(new Runnable() {
      @Override public void run() {
        call(me);
      }
    }, "air-call");
  }

  private static void go(Runnable r, String name) {
    Thread t = new Thread(r, name);
    t.setDaemon(true);
    t.start();
  }

  private void hear(DatagramSocket me) {
    byte[] b = new byte[1400];
    while (!me.isClosed()) try {
      DatagramPacket p = new DatagramPacket(b, b.length);
      me.receive(p);
      String t = new String(b, 0, p.getLength(), Ws.UTF);
      if (t.equals(ASK) && hosting()) say(me, HERE + card, p.getSocketAddress());
      else if (t.startsWith(HERE) && look && Lan.home(p.getAddress())) ear.found(p.getAddress().getHostAddress(), t.substring(HERE.length()));
    } catch (IOException e) {
      nap(200);
    }
  }

  private void call(DatagramSocket me) {
    for (int i = 0; !me.isClosed(); i++) {
      List<InetAddress> to = new ArrayList<InetAddress>();
      for (InterfaceAddress a : Lan.nets()) if (a.getBroadcast() != null) to.add(a.getBroadcast());
      for (InetAddress a : to) {
        if (look) say(me, ASK, new InetSocketAddress(a, port));
        if (hosting() && i % 2 == 0) say(me, HERE + card, new InetSocketAddress(a, port));
      }
      nap(1000);
    }
  }

  private static void say(DatagramSocket me, String t, SocketAddress to) {
    byte[] b = t.getBytes(Ws.UTF);
    try {
      me.send(new DatagramPacket(b, b.length, to));
    } catch (IOException e) {
      /* ამ ქსელში ახლა ვერ გავიდა: წამში ისევ ვცდით */
    }
  }

  private static void nap(int ms) {
    try {
      Thread.sleep(ms);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }
}
