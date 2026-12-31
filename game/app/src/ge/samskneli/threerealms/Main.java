package ge.samskneli.threerealms;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* აპის ერთადერთი ეკრანი: თამაშის გვერდი WebView-ში, მთელ ეკრანზე. თვითონ თამაში assets/www-შია და ინტერნეტი არ სჭირდება.
   რასაც ბრაუზერი ვერ აკეთებს, გვერდი window.Droid-ით ითხოვს (იხ. Bridge და js/app.js). */
public final class Main extends Activity {
  /* Google-ის მიერ ამისთვის გამოყოფილი სახელი: ქსელში არ არსებობს. სამყაროები ამ მისამართზეა მიბმული, ამიტომ არ უნდა შეიცვალოს */
  private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  private static final int OLD = 108, PICK = 1, SAVE = 2;

  private final Handler ui = new Handler(Looper.getMainLooper());
  private FrameLayout root;
  private WebView web;
  private ValueCallback<Uri[]> pick;
  private byte[] file;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    Window w = getWindow();
    w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) try {
      /* კამერის ამონაჭერის გვერდითაც ვხატავთ: ღილაკებს css-ის safe-area სწევს შიგნით */
      WindowManager.LayoutParams p = w.getAttributes();
      WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
      w.setAttributes(p);
    } catch (ReflectiveOperationException e) {
      Log.w("ThreeRealms", e);
    }
    root = new FrameLayout(this);
    root.setBackgroundColor(Color.rgb(22, 18, 46));
    setContentView(root);
    root.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() {
      @Override public void onGlobalLayout() {
        keyboard();
      }
    });
    open();
  }

  private void open() {
    try {
      web = new WebView(this);
    } catch (RuntimeException e) {
      Log.w("ThreeRealms", e);
      update();
      return;
    }
    WebSettings s = web.getSettings();
    Matcher v = Pattern.compile("Chrome/(\\d+)").matcher(s.getUserAgentString());
    if (v.find() && Integer.parseInt(v.group(1)) < OLD) {
      web.destroy();
      web = null;
      update();
      return;
    }
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setUseWideViewPort(true);
    s.setSupportZoom(false);
    s.setTextZoom(100);
    web.setBackgroundColor(Color.rgb(22, 18, 46));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.setHapticFeedbackEnabled(false);
    web.setOnLongClickListener(new View.OnLongClickListener() {
      @Override public boolean onLongClick(View q) {
        /* დიდხანს დაჭერა თხრაა და არა ტექსტის მონიშვნა; ჩასაწერ ველში კი ჩვეულებრივ მუშაობს */
        return web.getHitTestResult().getType() != WebView.HitTestResult.EDIT_TEXT_TYPE;
      }
    });
    web.setWebViewClient(new Pages());
    web.setWebChromeClient(new Files());
    web.addJavascriptInterface(new Bridge(), "Droid");
    root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    web.loadUrl(HOME);
    web.requestFocus();
  }

  /* WebView აკლია ან ძალიან ძველია */
  private void update() {
    new AlertDialog.Builder(this).setMessage(R.string.old).setCancelable(false).setPositiveButton(R.string.update, new DialogInterface.OnClickListener() {
      @Override public void onClick(DialogInterface d, int i) {
        view("https://play.google.com/store/apps/details?id=com.google.android.webview");
        finish();
      }
    }).setNegativeButton(R.string.close, new DialogInterface.OnClickListener() {
      @Override public void onClick(DialogInterface d, int i) {
        finish();
      }
    }).show();
  }

  private void view(String url) {
    try {
      startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    } catch (ActivityNotFoundException e) {
      Log.w("ThreeRealms", e);
    }
  }

  /* ---- ეკრანი ---- */
  private void bars() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean on) {
    super.onWindowFocusChanged(on);
    if (on) bars();
  }

  /* მთელ ეკრანზე გახსნილ ფანჯარას Android კლავიატურას თვითონ არ უთმობს ადგილს */
  private void keyboard() {
    if (web == null) return;
    Rect r = new Rect();
    root.getWindowVisibleDisplayFrame(r);
    int all = root.getHeight(), top[] = new int[2];
    root.getLocationOnScreen(top);
    int free = r.bottom - top[1], h = all - free > all / 5 && free > 0 ? free : ViewGroup.LayoutParams.MATCH_PARENT;
    ViewGroup.LayoutParams p = web.getLayoutParams();
    if (p.height == h) return;
    p.height = h;
    web.setLayoutParams(p);
    if (h < 0) bars();
  }

  @Override protected void onResume() {
    super.onResume();
    if (web != null) web.onResume();
  }

  @Override protected void onPause() {
    if (web != null) web.onPause();
    super.onPause();
  }

  @Override protected void onDestroy() {
    quiet();
    WebView w = web;
    web = null;
    if (w != null) {
      root.removeView(w);
      w.destroy();
    }
    super.onDestroy();
  }

  /* „უკან“: ჯერ თამაში წყვეტს (ფანჯრის დახურვა, პაუზა); სათაურის ეკრანიდან აპი უკანა ფონზე მიდის */
  @Override public void onBackPressed() {
    if (web == null) {
      finish();
      return;
    }
    final Runnable away = new Runnable() {
      @Override public void run() {
        moveTaskToBack(true);
      }
    };
    ui.postDelayed(away, 1500);
    web.evaluateJavascript("typeof App==='object'?App.back():0", new ValueCallback<String>() {
      @Override public void onReceiveValue(String r) {
        ui.removeCallbacks(away);
        if (!"1".equals(r)) away.run();
      }
    });
  }

  /* ---- გვერდის ფაილები აპიდან ---- */
  private static byte[] all(InputStream in) throws IOException {
    try {
      ByteArrayOutputStream b = new ByteArrayOutputStream();
      byte[] q = new byte[16384];
      for (int n; (n = in.read(q)) > 0; ) b.write(q, 0, n);
      return b.toByteArray();
    } finally {
      in.close();
    }
  }

  private byte[] asset(String path) throws IOException {
    return all(getAssets().open("www/" + path, AssetManager.ACCESS_STREAMING));
  }

  private final class Pages extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
      Uri u = q.getUrl();
      /* data: და blob: გვერდის საკუთარი სურათებია: მათ WebView თვითონ ხსნის */
      if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return null;
      Map<String, String> h = Collections.singletonMap("Cache-Control", "no-store");
      if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().length() > 1) try {
        String t = Lan.type(u.getPath());
        return new WebResourceResponse(t.split(";")[0], t.contains("utf-8") ? "utf-8" : null, 200, "OK", h, new ByteArrayInputStream(asset(u.getPath().substring(1))));
      } catch (IOException e) {
        /* ასეთი ფაილი არ არის */
      }
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }

    @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
      if (url.startsWith("https://" + HOST + "/")) return false;
      if (url.startsWith("https://") || url.startsWith("http://")) view(url);
      return true;
    }

    /* Android 8-დან: გვერდის პროცესი გაითიშა (მეხსიერება არ ეყო). თამაში ბოლო შენახვიდან იხსნება */
    public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      quiet();
      if (web == v) {
        web = null;
        root.removeView(v);
        v.destroy();
        open();
      }
      return true;
    }
  }

  private final class Files extends WebChromeClient {
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
      if (pick != null) pick.onReceiveValue(null);
      pick = done;
      if (ask(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK)) return true;
      pick = null;
      return false;
    }
  }

  private boolean ask(Intent i, int code) {
    try {
      startActivityForResult(i, code);
      return true;
    } catch (ActivityNotFoundException e) {
      return false;
    }
  }

  @Override protected void onActivityResult(int code, int r, Intent data) {
    final Uri u = r == RESULT_OK && data != null ? data.getData() : null;
    if (code == PICK && pick != null) {
      pick.onReceiveValue(u == null ? null : new Uri[] {u});
      pick = null;
    }
    if (code != SAVE) return;
    final byte[] b = file;
    file = null;
    if (u == null || b == null) {
      tell("saved", 0, "");
      return;
    }
    new Thread(new Runnable() {
      @Override public void run() {
        int ok = 1;
        try {
          OutputStream o = getContentResolver().openOutputStream(u);
          if (o == null) throw new IOException("no stream");
          try {
            o.write(b);
          } finally {
            o.close();
          }
        } catch (IOException | SecurityException e) {
          Log.w("ThreeRealms", e);
          ok = -1;
        }
        tell("saved", ok, "");
      }
    }, "save").start();
  }

  /* ---- ამბები გვერდისთვის: რაც ერთად დაგროვდა, ერთად მიდის ---- */
  private final ConcurrentLinkedQueue<String> news = new ConcurrentLinkedQueue<String>();
  private final AtomicBoolean due = new AtomicBoolean();
  private final Runnable flush = new Runnable() {
    @Override public void run() {
      due.set(false);
      StringBuilder b = new StringBuilder("typeof App==='object'&&App.hear([");
      for (String s; (s = news.poll()) != null; ) b.append(s).append(',');
      if (web != null) web.evaluateJavascript(b.append("])").toString(), null);
    }
  };

  private void tell(String kind, int id, String text) {
    news.add("[\"" + kind + "\"," + id + "," + JSONObject.quote(text) + "]");
    if (due.compareAndSet(false, true)) ui.post(flush);
  }

  /* ---- ქსელი ---- */
  private final Map<Integer, Ws> wires = new ConcurrentHashMap<Integer, Ws>();
  private final AtomicInteger ids = new AtomicInteger();
  private Lan lan;
  private int turn;
  private WifiManager.WifiLock fast;
  private WifiManager.MulticastLock wide;
  private final Air air = new Air(new Air.Ear() {
    @Override public void found(String ip, String card) {
      tell("found", 0, ip + " " + card);
    }
  }, Air.PORT);

  /* Wi-Fi ამ დროს ენერგიას არ ზოგავს: დაზოგვა ყოველ პაკეტს აგვიანებს, საერთო ძახილს კი სულ კარგავს */
  private synchronized void locks() {
    WifiManager m = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
    if (m == null) return;
    if (fast == null) {
      fast = m.createWifiLock(Build.VERSION.SDK_INT >= 29 ? 4 : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "three-realms");
      fast.setReferenceCounted(false);
      wide = m.createMulticastLock("three-realms");
      wide.setReferenceCounted(false);
    }
    if (lan != null || !wires.isEmpty()) fast.acquire();
    else if (fast.isHeld()) fast.release();
    if (air.on()) wide.acquire();
    else if (wide.isHeld()) wide.release();
  }

  private synchronized void quiet() {
    for (Ws w : wires.values()) w.close();
    wires.clear();
    air.card("");
    air.look(false);
    if (lan != null) lan.stop();
    lan = null;
    locks();
  }

  /* window.Droid: ამ ბრძანებებს მხოლოდ აპში ჩადებული გვერდი იძახებს, სხვა გვერდი აქ არ იხსნება */
  private final class Bridge {
    /* მასპინძლობა: ირთვება სერვერი. აბრუნებს პორტს, 0 ნიშნავს, რომ ვერ ჩაირთო */
    @JavascriptInterface public int host() {
      synchronized (Main.this) {
        turn++;
        if (lan == null) try {
          Lan l = new Lan(new Lan.Files() {
            @Override public byte[] read(String path) throws IOException {
              return asset(path);
            }
          });
          l.start(Lan.PORT);
          lan = l;
        } catch (IOException e) {
          Log.w("ThreeRealms", e);
          return 0;
        }
        locks();
        return lan.port();
      }
    }

    /* ბარათი ახლომახლო ტელეფონებისთვის; ცარიელი: აღარ ვიძახით */
    @JavascriptInterface public void card(String json) {
      air.card(json);
      locks();
    }

    /* სერვერი ცოტა ხნის მერე ჩერდება: ჯერ დამშვიდობება უნდა წავიდეს */
    @JavascriptInterface public void unhost() {
      air.card("");
      synchronized (Main.this) {
        final int me = turn;
        ui.postDelayed(new Runnable() {
          @Override public void run() {
            synchronized (Main.this) {
              if (me != turn) return;
              if (lan != null) lan.stop();
              lan = null;
              locks();
            }
          }
        }, 2500);
      }
    }

    @JavascriptInterface public void find(boolean on) {
      air.look(on);
      locks();
    }

    @JavascriptInterface public String address() {
      return Lan.address();
    }

    /* კავშირი სხვა ტელეფონთან ან საკუთარ სერვერთან. at: „ip:პორტი“ */
    @JavascriptInterface public int dial(final String at) {
      final int id = ids.incrementAndGet();
      new Thread(new Runnable() {
        @Override public void run() {
          Ws w = null;
          try {
            int i = at.lastIndexOf(':');
            w = Ws.dial(at.substring(0, i), Integer.parseInt(at.substring(i + 1)), new Ws.Ear() {
              @Override public void text(Ws q, String t) {
                tell("text", id, t);
              }

              @Override public void gone(Ws q) {
                if (wires.remove(id) != null) tell("gone", id, "");
                locks();
              }
            });
          } catch (IOException | RuntimeException e) {
            tell("gone", id, "");
          }
          if (w == null) return;
          wires.put(id, w);
          locks();
          tell("open", id, "");
          w.run();
        }
      }, "dial").start();
      return id;
    }

    @JavascriptInterface public int send(int id, String t) {
      Ws w = wires.get(id);
      return w == null ? 0 : w.send(t);
    }

    @JavascriptInterface public void hang(int id) {
      Ws w = wires.remove(id);
      if (w != null) w.close();
      locks();
    }

    /* სამყაროს ფაილი: სად შეინახოს, ადამიანი ირჩევს */
    @JavascriptInterface public void save(final String name, final String b64) {
      ui.post(new Runnable() {
        @Override public void run() {
          file = Base64.decode(b64, Base64.DEFAULT);
          if (ask(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name), SAVE)) return;
          file = null;
          tell("saved", -1, "");
        }
      });
    }

    @JavascriptInterface public void share(String text) {
      startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
  }
}
