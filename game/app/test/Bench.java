package ge.samskneli.threerealms;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Paths;

/* ტელეფონის ქსელის ნაწილი კომპიუტერზე, ცდებისთვის (იხ. tests/app.test.js). აპში არ იდება.
   serve ფაილები · dial მისამართი პორტი · air პორტი: ბრძანებები სტრიქონებად შემოდის, ამბები სტრიქონებად გადის */
public final class Bench {
  private static synchronized void say(String t) {
    byte[] b = (t + "\n").getBytes(Ws.UTF);
    System.out.write(b, 0, b.length);
    System.out.flush();
  }

  public static void main(final String[] a) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, Ws.UTF));
    if (a[0].equals("serve")) {
      Lan l = new Lan(new Lan.Files() {
        @Override public byte[] read(String path) throws IOException {
          return Files.readAllBytes(Paths.get(a[1], path));
        }
      });
      say("port " + l.start(Lan.PORT));
      while (in.readLine() != null) continue;
      l.stop();
    } else if (a[0].equals("dial")) {
      Ws w = Ws.dial(a[1], Integer.parseInt(a[2]), new Ws.Ear() {
        @Override public void text(Ws q, String t) {
          say("text " + t);
        }

        @Override public void gone(Ws q) {
          say("gone");
        }
      });
      new Thread(w).start();
      say("open");
      for (String t; (t = in.readLine()) != null; ) if (t.equals("close")) w.close();
      else w.send(t);
    } else {
      Air r = new Air(new Air.Ear() {
        @Override public void found(String ip, String card) {
          say("found " + ip + " " + card);
        }
      }, Integer.parseInt(a[1]));
      for (String t; (t = in.readLine()) != null; ) if (t.startsWith("look")) r.look(t.endsWith("1"));
      else r.card(t.substring(5));
    }
    System.exit(0);
  }
}
