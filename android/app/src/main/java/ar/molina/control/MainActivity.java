package ar.molina.control;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Puente con los widgets de la pantalla de inicio
        registerPlugin(WidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        saveRoute(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (saveRoute(intent) && bridge != null && bridge.getWebView() != null) {
            // La app ya estaba abierta: le avisamos que vaya a la pantalla del widget
            bridge.getWebView().post(() ->
                bridge.getWebView().evaluateJavascript("window.__controlRoute && window.__controlRoute()", null));
        }
    }

    // Guarda la pantalla que pidió el widget (ej: "nuevo?tipo=gasto") para que la web la lea
    private boolean saveRoute(Intent intent) {
        if (intent == null) return false;
        String route = intent.getStringExtra(Widgets.EXTRA_ROUTE);
        if (route == null || route.isEmpty()) return false;
        getSharedPreferences(Widgets.PREFS, MODE_PRIVATE).edit().putString("route", route).apply();
        intent.removeExtra(Widgets.EXTRA_ROUTE);
        return true;
    }
}
