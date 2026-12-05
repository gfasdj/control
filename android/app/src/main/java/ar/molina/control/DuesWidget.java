package ar.molina.control;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

// Widget "Próximos vencimientos"
public class DuesWidget extends AppWidgetProvider {
    private static final int[][] ROWS = {
        { R.id.w_due1, R.id.w_due1_name, R.id.w_due1_when, R.id.w_due1_amount },
        { R.id.w_due2, R.id.w_due2_name, R.id.w_due2_when, R.id.w_due2_amount },
        { R.id.w_due3, R.id.w_due3_name, R.id.w_due3_when, R.id.w_due3_amount },
        { R.id.w_due4, R.id.w_due4_name, R.id.w_due4_when, R.id.w_due4_amount },
    };

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = Widgets.data(c);
        boolean ready = Widgets.ready(d);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_dues);
            int shown = Widgets.fillDues(v, ready ? d.optJSONArray("dues") : null, ROWS);
            v.setViewVisibility(R.id.w_empty, shown == 0 ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.w_empty, ready ? "No hay vencimientos próximos 🎉" : "Abrí Control para ver tus vencimientos");
            v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, "vencimientos", 20));
            v.setOnClickPendingIntent(R.id.w_add, Widgets.open(c, "vencimientos", 21));
            m.updateAppWidget(id, v);
        }
    }
}
