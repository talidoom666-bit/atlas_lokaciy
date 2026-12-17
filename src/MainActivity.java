package art.calcifer.atlaslocations;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.atomic.AtomicBoolean;
import java.io.IOException;

public final class MainActivity extends Activity {
    private WebView web;
    private static final int EXPORT=41, SAVE_MAP=42, OPEN_MAP=43;
    private static final int MAP_MAX=2*1024*1024;
    private final AtomicBoolean fileDialog=new AtomicBoolean(false);
    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(245,241,231));
        web.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                    i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;
        });
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.addJavascriptInterface(new Bridge(),"AtlasAndroid");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){ return true; }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }
    private final class Bridge {
        @JavascriptInterface public void finishApp() { runOnUiThread(() -> finish()); }
        @JavascriptInterface public void savePdf(String title,String b64) {
            prepareSave(title,b64,"application/pdf","pending_pdf",EXPORT,14000000,true);
        }
        @JavascriptInterface public void saveMap(String title,String b64) {
            prepareSave(title,b64,"application/json","pending_map",SAVE_MAP,MAP_MAX,false);
        }
        @JavascriptInterface public void openMap() {
            if(!fileDialog.compareAndSet(false,true))return;
            runOnUiThread(() -> {
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                // Some storage providers label .json files as plain text or as binary.
                i.setType("*/*");
                launchDocument(i,OPEN_MAP,null);
            });
        }
    }
    private void prepareSave(String title,String b64,String mime,String pending,int request,int max,boolean pdf){
        if(!fileDialog.compareAndSet(false,true))return;
        if(title==null || b64==null || b64.length()>4*((max+2)/3)) {
            fileDialog.set(false);
            runOnUiThread(() -> notifyUser("Файл слишком большой"));return;
        }
        try {
            byte[] bytes=Base64.decode(b64,Base64.DEFAULT);
            if(bytes.length>max || bytes.length<2 ||
              (pdf && (bytes.length<5 || bytes[0]!='%'||bytes[1]!='P'||bytes[2]!='D'||bytes[3]!='F')))throw new IOException();
            try(OutputStream f=openFileOutput(pending,MODE_PRIVATE)){ f.write(bytes); }
            runOnUiThread(() -> {
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.setType(mime);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.putExtra(Intent.EXTRA_TITLE,title);
                launchDocument(i,request,pending);
            });
        } catch (Exception e){
            deleteFile(pending);fileDialog.set(false);
            runOnUiThread(()->notifyUser("Не удалось подготовить файл"));
        }
    }
    private void launchDocument(Intent intent,int code,String pending){
        try{ startActivityForResult(intent,code); }
        catch(android.content.ActivityNotFoundException e){
            if(pending!=null)deleteFile(pending);
            fileDialog.set(false);notifyUser("На устройстве нет приложения для выбора файлов");
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request!=EXPORT && request!=SAVE_MAP && request!=OPEN_MAP)return;
        final String pending=request==SAVE_MAP?"pending_map":"pending_pdf";
        if(result!=RESULT_OK || data==null || data.getData()==null){
            if(request!=OPEN_MAP)deleteFile(pending);
            fileDialog.set(false);return;
        }
        final android.net.Uri uri=data.getData();
        fileDialog.set(true);
        new Thread(() -> {
            String message=null;
            try {
                if(request==OPEN_MAP){
                    try(InputStream in=getContentResolver().openInputStream(uri);
                        ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        if(in==null)throw new IOException();
                        byte[] buf=new byte[32768]; int n;
                        while((n=in.read(buf))!=-1){
                            if(out.size()+n>MAP_MAX){
                                runOnUiThread(() -> notifyUser("Файл карты больше 2 МБ"));
                                return;
                            }
                            out.write(buf,0,n);
                        }
                        String encoded=Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
                        runOnUiThread(() -> web.evaluateJavascript("window.atlasImportBase64 && atlasImportBase64('"+encoded+"')",null));
                    }
                } else {
                    try(InputStream in=openFileInput(pending);
                        OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        byte[] buf=new byte[32768]; int n; while((n=in.read(buf))!=-1)out.write(buf,0,n);
                    }
                    message=request==EXPORT?"PDF сохранён":"Файл карты сохранён";
                }
            } catch(Exception e){message=request==OPEN_MAP?"Не удалось прочитать файл карты":"Не удалось сохранить файл";}
            finally{
                if(request!=OPEN_MAP)deleteFile(pending);
                fileDialog.set(false);
                if(message!=null){final String text=message;runOnUiThread(() -> notifyUser(text));}
            }
        }).start();
    }
    private void notifyUser(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    @Override public void onBackPressed(){web.evaluateJavascript("window.atlasBack && atlasBack()",null);}
}
