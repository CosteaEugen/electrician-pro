package be.electricianpro.app;

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the ready-made list from the web app and refreshes the home-screen widget. */
@CapacitorPlugin(name = "ItemsWidget")
public class ItemsWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json", "{}");
        Context c = getContext();
        c.getSharedPreferences(ItemsWidgetProvider.PREFS, Context.MODE_PRIVATE).edit().putString("data", json).apply();
        ItemsWidgetProvider.pruneHidden(c);
        ItemsWidgetProvider.refresh(c);
        call.resolve();
    }
}
