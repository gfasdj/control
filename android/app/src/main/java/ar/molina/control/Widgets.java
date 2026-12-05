package ar.molina.control;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

// Utilidades comunes de los widgets
public final class Widgets {
    public static final String PREFS = "control_widgets";
    public static final String EXTRA_ROUTE = "control_route";

    static final int TEXT = Color.parseColor("#EEF2F7");
    static final int MUTED = Color.parseColor("#9AA7B8");
    static final int WARN = Color.parseColor("#FBBF24");
    static final int CRIT = Color.parseColor("#F87171");
    static final int OK = Color.parseColor("#34D399");

    private Widgets() {}

    static JSONObject data(Context c) {
        try {
            return new JSONObject(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static boolean ready(JSONObject d) {
        return d.optBoolean("ready", false);
    }

    // Abre la app en una pantalla (ruta de la web, ej: "nuevo?tipo=gasto")
    static PendingIntent open(Context c, String route, int requestCode) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(Intent.ACTION_VIEW);
        i.setData(Uri.parse("control://widget/" + requestCode));   // hace única cada acción
        i.putExtra(EXTRA_ROUTE, route);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static int statusColor(String s) {
        if ("crit".equals(s)) return CRIT;
        if ("warn".equals(s)) return WARN;
        return MUTED;
    }

    // Rellena hasta 4 filas de vencimientos (nombre, cuándo, monto)
    static int fillDues(RemoteViews v, JSONArray dues, int[][] rows) {
        int shown = 0;
        for (int i = 0; i < rows.length; i++) {
            JSONObject d = dues != null ? dues.optJSONObject(i) : null;
            if (d == null) { v.setViewVisibility(rows[i][0], View.GONE); continue; }
            v.setViewVisibility(rows[i][0], View.VISIBLE);
            v.setTextViewText(rows[i][1], d.optString("icon", "📅") + "  " + d.optString("name"));
            v.setTextViewText(rows[i][2], d.optString("when"));
            v.setTextColor(rows[i][2], statusColor(d.optString("status")));
            v.setTextViewText(rows[i][3], d.optString("amount"));
            shown++;
        }
        return shown;
    }

    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        Class<?>[] providers = { SummaryWidget.class, DuesWidget.class, QuickWidget.class, HomeWidget.class };
        for (Class<?> k : providers) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids == null || ids.length == 0) continue;
            Intent u = new Intent(c, k);
            u.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            u.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            c.sendBroadcast(u);
        }
    }
}
