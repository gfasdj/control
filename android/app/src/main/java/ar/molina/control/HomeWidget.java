package ar.molina.control;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

// Widget "La casa este mes"
public class HomeWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = Widgets.data(c);
        JSONObject h = Widgets.ready(d) ? d.optJSONObject("home") : null;
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_home);
            v.setTextViewText(R.id.w_home_total, h != null ? h.optString("total", "$ 0") : "Abrí Control");
            v.setTextViewText(R.id.w_home_pct, h != null ? h.optString("pct", "") : "");
            v.setViewVisibility(R.id.w_home_pct, h != null && !h.optString("pct", "").isEmpty() ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.w_home_rent, h != null ? h.optString("rent", "") : "");
            v.setTextViewText(R.id.w_home_next, h != null ? h.optString("next", "") : "");
            v.setTextColor(R.id.w_home_next, h != null ? Widgets.statusColor(h.optString("nextStatus")) : Widgets.MUTED);
            v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, "casa", 40));
            m.updateAppWidget(id, v);
        }
    }
}
