package ar.molina.control;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

// Widget "Carga rápida": abre la app directo en el formulario
public class QuickWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_quick);
            v.setOnClickPendingIntent(R.id.w_q_expense, Widgets.open(c, "nuevo?tipo=gasto", 30));
            v.setOnClickPendingIntent(R.id.w_q_income, Widgets.open(c, "nuevo?tipo=ingreso", 31));
            v.setOnClickPendingIntent(R.id.w_q_fuel, Widgets.open(c, "nafta", 32));
            v.setOnClickPendingIntent(R.id.w_q_home, Widgets.open(c, "casa", 33));
            m.updateAppWidget(id, v);
        }
    }
}
