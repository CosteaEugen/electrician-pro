package be.electricianpro.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class ItemsWidgetProvider extends AppWidgetProvider {
    public static final String PREFS = "ep_widget";
    static final String ACTION_HIDE = "be.electricianpro.app.HIDE_ITEM";
    static final String ACTION_RESTORE = "be.electricianpro.app.RESTORE_ITEMS";
    static final String EXTRA_ITEM = "itemId";
    /** Items ticked off in the widget. They are only hidden here: the app's data is not changed. */
    private static final String HIDDEN = "hidden";

    static Set<String> hidden(Context ctx) {
        return new HashSet<>(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getStringSet(HIDDEN, new HashSet<String>()));
    }

    private static void saveHidden(Context ctx, Set<String> ids) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putStringSet(HIDDEN, ids).commit();
    }

    /** New data from the app: forget ticks of items that are no longer in the list. */
    static void pruneHidden(Context ctx) {
        Set<String> kept = hidden(ctx);
        kept.retainAll(itemIds(ctx));
        saveHidden(ctx, kept);
    }

    private static Set<String> itemIds(Context ctx) {
        Set<String> ids = new HashSet<>();
        try {
            JSONArray a = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "{}")).optJSONArray("items");
            for (int i = 0; a != null && i < a.length(); i++) ids.add(a.getJSONObject(i).optString("id"));
        } catch (Exception ignored) { }
        return ids;
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String action = intent.getAction();
        if (ACTION_HIDE.equals(action)) {
            String item = intent.getStringExtra(EXTRA_ITEM);
            if (item == null) return;
            Set<String> ids = hidden(ctx);
            ids.add(item);
            saveHidden(ctx, ids);
            refresh(ctx);
        } else if (ACTION_RESTORE.equals(action)) {
            saveHidden(ctx, new HashSet<String>());
            refresh(ctx);
        } else if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            refresh(ctx); // redraw after an app update, so no stale widget stays on the screen
        } else {
            super.onReceive(ctx, intent);
        }
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, android.os.Bundle options) {
        // the user resized the widget: redraw so the compact layout kicks in / out
        mgr.updateAppWidget(id, build(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(id, R.id.widget_list);
    }

    /** Size steps S / M / L → text sizes in sp: {title, count, name, sub} */
    static float[] sizes(String s) {
        if ("S".equals(s)) return new float[] { 14, 11, 12, 10 };
        if ("L".equals(s)) return new float[] { 18, 13, 16, 12 };
        return new float[] { 16, 12, 14, 11 };
    }

    static RemoteViews build(Context ctx, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_items);
        String title = "Materiale";
        String empty = "";
        String count = "0";
        String size = "M";
        boolean light = false;
        try {
            JSONObject o = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "{}"));
            title = o.optString("title", title);
            empty = o.optString("empty", "");
            count = String.valueOf(o.optInt("count", 0));
            size = o.optString("size", "M");
            light = o.optBoolean("light", false);
        } catch (Exception ignored) { }
        int ticked = 0;
        Set<String> gone = hidden(ctx);
        gone.retainAll(itemIds(ctx));
        ticked = gone.size();
        try { count = String.valueOf(Math.max(0, Integer.parseInt(count) - ticked)); } catch (Exception ignored) { }
        float[] sz = sizes(size);
        v.setViewVisibility(R.id.widget_restore, ticked > 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.widget_restore, "\u21BA " + ticked);
        v.setTextColor(R.id.widget_restore, light ? 0xFF64748B : 0xFF94A3B8);
        v.setOnClickPendingIntent(R.id.widget_restore, PendingIntent.getBroadcast(ctx, 2,
                new Intent(ctx, ItemsWidgetProvider.class).setAction(ACTION_RESTORE),
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0)));
        v.setInt(R.id.widget_root, "setBackgroundResource", light ? R.drawable.widget_bg_light : R.drawable.widget_bg_dark);
        v.setTextViewText(R.id.widget_title, title);
        v.setTextColor(R.id.widget_title, light ? 0xFFB45309 : 0xFFF5B800);
        v.setTextViewTextSize(R.id.widget_title, android.util.TypedValue.COMPLEX_UNIT_SP, sz[0]);
        v.setTextViewText(R.id.widget_count, count);
        v.setTextViewTextSize(R.id.widget_count, android.util.TypedValue.COMPLEX_UNIT_SP, sz[1]);
        v.setTextViewText(R.id.widget_empty, empty);
        v.setTextColor(R.id.widget_empty, light ? 0xFF64748B : 0xFF94A3B8);
        v.setTextViewTextSize(R.id.widget_empty, android.util.TypedValue.COMPLEX_UNIT_SP, sz[2]);

        Intent svc = new Intent(ctx, ItemsWidgetService.class);
        svc.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
        v.setRemoteAdapter(R.id.widget_list, svc);
        v.setEmptyView(R.id.widget_list, R.id.widget_empty);

        Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (launch != null) {
            int immutable = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
            v.setOnClickPendingIntent(R.id.widget_header, PendingIntent.getActivity(ctx, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | immutable));
        }
        // rows: only the circle is clickable; it sends the item id back to this receiver
        v.setPendingIntentTemplate(R.id.widget_list, PendingIntent.getBroadcast(ctx, 1,
                new Intent(ctx, ItemsWidgetProvider.class).setAction(ACTION_HIDE),
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
        return v;
    }

    /** Re-draws every placed widget with the latest data. */
    public static void refresh(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, ItemsWidgetProvider.class));
        if (ids.length == 0) return;
        for (int id : ids) mgr.updateAppWidget(id, build(ctx, id));
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }
}
