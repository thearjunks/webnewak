import {randomBytes} from "node:crypto";
import {existsSync,mkdirSync,writeFileSync} from "node:fs";
import path from "node:path";
import readline from "node:readline";
import {configureSupportUser,privateDirectory,closeSupportStore} from "../app/lib/support-store.js";

const args=process.argv.slice(2),option=name=>args.includes(name)?args[args.indexOf(name)+1]:undefined;
async function hiddenPassword(){
 if(!process.stdin.isTTY)throw Error("Run interactively to enter a password, or use --generate for a private local access file.");
 process.stdout.write("New password (14 characters minimum): ");
 readline.emitKeypressEvents(process.stdin);process.stdin.setRawMode(true);process.stdin.resume();
 return new Promise((resolve,reject)=>{let value="";const listener=(_text,key)=>{if(key?.ctrl&&key?.name==="c")finish(null);else if(key?.name==="return")finish(value);else if(key?.name==="backspace")value=value.slice(0,-1);else if(!key?.ctrl&&!key?.meta&&_text)value+=_text;};function finish(result){process.stdin.off("keypress",listener);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write("\n");result===null?reject(Error("Cancelled.")):resolve(result);}process.stdin.on("keypress",listener);});
}
try{
 const name=option("--name")||"ak-admin",role=option("--role")||"admin",generate=args.includes("--generate"),reset=args.includes("--reset");
 const accessFile=path.join(privateDirectory(),"admin-access.txt");
 if(generate&&existsSync(accessFile)&&!reset)throw Error("A private access file already exists. Use --reset only to deliberately replace this user's credentials.");
 const password=generate?randomBytes(24).toString("base64url"):await hiddenPassword();
 const user=configureSupportUser({name,password,role,reset});
 if(generate){mkdirSync(privateDirectory(),{recursive:true,mode:0o700});writeFileSync(accessFile,`AK support dashboard\nURL: http://127.0.0.1:3400/admin/ai\nUsername: ${user.name}\nPassword: ${password}\nRole: ${user.role}\n\nPrivate local credential. Keep this file private and delete it after saving the password in your password manager.\n`,{mode:0o600});console.log(`Access configured. Credentials saved privately to: ${accessFile}`);}
 else console.log(`Access configured for ${user.name} (${user.role}).`);
}catch(error){console.error(error.message);process.exitCode=1;}finally{closeSupportStore();}
