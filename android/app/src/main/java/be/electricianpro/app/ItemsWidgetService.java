package be.electricianpro.app;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public class ItemsWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext());
    }

    static class Factory implements RemoteViewsFactory {
        private final Context ctx;
        private final List<String[]> rows = new ArrayList<>();

        Factory(Context ctx) { this.ctx = ctx; }

        @Override public void onCreate() { }

        @Override
        public void onDataSetChanged() {
            rows.clear();
            try {
                JSONObject o = new JSONObject(ctx.getSharedPreferences(ItemsWidgetProvider.PREFS, Context.MODE_PRIVATE).getString("data", "{}"));
                JSONArray a = o.optJSONArray("items");
                if (a == null) return;
                for (int i = 0; i < a.length(); i++) {
                    JSONObject it = a.getJSONObject(i);
                    rows.add(new String[] { it.optString("n"), it.optString("s") });
                }
            } catch (Exception ignored) { }
        }

        @Override public void onDestroy() { rows.clear(); }
        @Override public int getCount() { return rows.size(); }

        @Override
        public RemoteViews getViewAt(int pos) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_item);
            if (pos < 0 || pos >= rows.size()) return v;
            String[] r = rows.get(pos);
            v.setTextViewText(R.id.widget_item_name, r[0]);
            v.setTextViewText(R.id.widget_item_sub, r[1]);
            v.setViewVisibility(R.id.widget_item_sub, r[1].isEmpty() ? View.GONE : View.VISIBLE);
            v.setOnClickFillInIntent(R.id.widget_item_root, new Intent());
            return v;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int pos) { return pos; }
        @Override public boolean hasStableIds() { return false; }
    }
}
