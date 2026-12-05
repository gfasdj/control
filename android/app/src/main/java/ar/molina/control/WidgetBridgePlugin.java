package ar.molina.control;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// La web le pasa a los widgets un resumen (ya formateado) y lee a qué pantalla ir al tocar un widget
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("data", "{}");
        Context ctx = getContext();
        ctx.getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE).edit().putString("data", json).apply();
        Widgets.refreshAll(ctx);
        call.resolve();
    }

    @PluginMethod
    public void consumeRoute(PluginCall call) {
        SharedPreferences p = getContext().getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE);
        String route = p.getString("route", "");
        p.edit().remove("route").apply();
        JSObject ret = new JSObject();
        ret.put("route", route == null ? "" : route);
        call.resolve(ret);
    }
}
