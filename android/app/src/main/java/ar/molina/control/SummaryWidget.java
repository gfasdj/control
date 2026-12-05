package ar.molina.control;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

// Widget "Resumen del mes": balance, ingresos, gastos y botones para cargar
public class SummaryWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = Widgets.data(c);
        boolean ready = Widgets.ready(d);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_summary);
            v.setTextViewText(R.id.w_title, ready ? d.optString("household", "Control") + " · " + d.optString("month", "") : "Control");
            v.setTextViewText(R.id.w_balance, ready ? d.optString("balance", "$ 0") : "Abrí Control");
            v.setTextColor(R.id.w_balance, ready && d.optBoolean("negative", false) ? Widgets.CRIT : Widgets.TEXT);
            v.setTextViewText(R.id.w_income, ready ? d.optString("income", "$ 0") : "—");
            v.setTextViewText(R.id.w_expense, ready ? d.optString("expense", "$ 0") : "—");
            v.setViewVisibility(R.id.w_updated, ready ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.w_updated, "Act. " + d.optString("updated", ""));
            v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, "inicio", 10));
            v.setOnClickPendingIntent(R.id.w_add_expense, Widgets.open(c, "nuevo?tipo=gasto", 11));
            v.setOnClickPendingIntent(R.id.w_add_income, Widgets.open(c, "nuevo?tipo=ingreso", 12));
            m.updateAppWidget(id, v);
        }
    }
}
