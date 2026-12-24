package be.electricianpro.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONObject;

public class ItemsWidgetProvider extends AppWidgetProvider {
    public static final String PREFS = "ep_widget";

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
        float[] sz = sizes(size);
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
            int mutable = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
            v.setOnClickPendingIntent(R.id.widget_header, PendingIntent.getActivity(ctx, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | immutable));
            v.setPendingIntentTemplate(R.id.widget_list, PendingIntent.getActivity(ctx, 1, launch, PendingIntent.FLAG_UPDATE_CURRENT | mutable));
        }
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
