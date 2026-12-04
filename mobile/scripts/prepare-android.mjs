// Turns the stock Capacitor Android project (after `npx cap add android`) into Pharmosia's:
// icons and opening colours, the native plugin, permissions asked only when used, sign-in links, backup rules,
// HTTPS-only networking, version numbers and release signing. Safe to run again: every step overwrites.
import {readFileSync,writeFileSync,existsSync,rmSync,cpSync,readdirSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const appId=pkg.pharmosia.appId,versionName=pkg.version,versionCode=Number(process.env.PHARMOSIA_VERSION_CODE||pkg.pharmosia.versionCode);
const app=join(root,'android','app'),main=join(app,'src','main'),res=join(main,'res');
if(!existsSync(main))throw Error('run `npx cap add android` first');
const must=(cond,what)=>{if(!cond)throw Error('prepare-android: could not '+what+' (the Capacitor template changed?)')};

// 1. Resources: drop the template's splash pictures and icons, then lay ours over the top.
for(const d of readdirSync(res)){
 const p=join(res,d);
 if(/^drawable/.test(d)){for(const f of readdirSync(p))if(/^splash\.png$|^ic_launcher_foreground\.xml$/.test(f))rmSync(join(p,f));}
 if(/^mipmap-/.test(d))rmSync(p,{recursive:true,force:true});
}
rmSync(join(res,'values','ic_launcher_background.xml'),{force:true});
cpSync(join(root,'native','res'),res,{recursive:true});

// 2. Java: our MainActivity and plugin replace the template's.
const javaDir=join(main,'java',...appId.split('.'));
mkdirSync(javaDir,{recursive:true});
for(const f of readdirSync(join(root,'native','java')))cpSync(join(root,'native','java',f),join(javaDir,f));

// 3. Manifest.
const mf=join(main,'AndroidManifest.xml');let m=readFileSync(mf,'utf8');
must(m.includes('android:allowBackup="true"'),'find allowBackup');
m=m.replace('android:allowBackup="true"','android:allowBackup="false"\n        android:fullBackupContent="false"\n        android:dataExtractionRules="@xml/data_extraction_rules"\n        android:networkSecurityConfig="@xml/network_security_config"\n        android:usesCleartextTraffic="false"');
const filters=`
            <!-- Google sign-in hands back to the app (see src/appauth.mjs) -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="pharmosia" android:host="auth" />
                <data android:scheme="pharmosia" android:host="watch" />
            </intent-filter>
            <!-- Links to the platform open in the app when it is installed (verified by /.well-known/assetlinks.json) -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="pharmosia.pages.dev" android:pathPrefix="/app/" />
            </intent-filter>
`;
must(/<\/intent-filter>\s*\n\s*<\/activity>/.test(m),'find the launcher intent filter');
m=m.replace(/(<\/intent-filter>)(\s*\n\s*<\/activity>)/,'$1'+filters+'$2');
const perms=`
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <!-- Asked only when the person taps the microphone (voice questions to the assistant) -->
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <!-- Asked only when the person chooses to take a photo (profile picture, photo to the assistant) -->
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <!-- Only Android 9 and older need this to save a file the person asked for into Downloads -->
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <queries>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
    </queries>
`;
must(m.includes('<uses-permission android:name="android.permission.INTERNET" />'),'find the INTERNET permission');
m=m.replace('<uses-permission android:name="android.permission.INTERNET" />','<uses-permission android:name="android.permission.INTERNET" />'+perms);
writeFileSync(mf,m);

// 4. Gradle: versions and release signing (the key comes from CI secrets, never from the repository).
const bg=join(app,'build.gradle');let g=readFileSync(bg,'utf8');
must(/versionCode \d+/.test(g)&&/versionName "[^"]*"/.test(g),'find the version lines');
g=g.replace(/versionCode \d+/,'versionCode '+versionCode).replace(/versionName "[^"]*"/,'versionName "'+versionName+'"');
must(g.includes('buildTypes {'),'find buildTypes');
g=g.replace('    buildTypes {',`    signingConfigs {
        release {
            def ks = System.getenv("PHARMOSIA_KEYSTORE")
            if (ks) {
                storeFile file(ks)
                storeType "pkcs12"
                storePassword System.getenv("PHARMOSIA_KEYSTORE_PASSWORD")
                keyAlias "pharmosia"
                keyPassword System.getenv("PHARMOSIA_KEYSTORE_PASSWORD")
            }
        }
    }
    buildTypes {`);
must(/release \{\s*\n\s*minifyEnabled false/.test(g),'find the release build type');
g=g.replace(/(buildTypes \{\s*\n\s*release \{)/,'$1\n            signingConfig System.getenv("PHARMOSIA_KEYSTORE") ? signingConfigs.release : signingConfigs.debug');
writeFileSync(bg,g);

// 5. The user agent carries the app version (the server labels the device; the interface knows it is the app).
const cc=join(main,'assets','capacitor.config.json');
if(existsSync(cc)){const c=JSON.parse(readFileSync(cc,'utf8'));c.android=c.android||{};c.android.appendUserAgent='PharmosiaApp/'+versionName;writeFileSync(cc,JSON.stringify(c,null,2));}
console.log('prepared',appId,versionName,'('+versionCode+')');
