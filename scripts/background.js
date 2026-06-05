// Background script running when the extension is not active.
// Useful for running things in the background while the user is free to do
// whatever they please.

// TODO:
// clean up code

var active_mailers = [],                  // List of active tabs that are emailers
    finished_mailer = null,               // Tab id that has recently finished emailing.
    mailer = {active:false,tab_id:null};  // Current active mailer info

// Functions list start
// -----------------------------------------------------------------------------
// Trim the contents of the url and get the main domain and its TLDs
// example: http://mail.google.com/inbox -> mail.google.com
function trim_domain(url) {
  var this_domain = url.match(/(?:https?:\/\/)?(?:www\.)?(.*?)\//);
  return this_domain[this_domain.length -1];
}

// Submitting information to system - asynchronous and can ignore callback.

// NULL if the server didnt give us a 200 response
// success: true if the response was good, and data: provides the response info.
function post(url, params, callback){
	var x = new XMLHttpRequest();
	x.onload=x.onerror = function() {
		// typeof callback === 'function' && callback(x.responseText);
    if(x.status === 200) {
      callback({success: true, data: x.responseText});
    }else{
      callback(null);
    }
	};
	x.open("POST", url, true);
	x.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
	x.send(params);
}

// synchronous post function
function post_async(url, params){
  return new Promise(async (resolve, error) => {
    var x = new XMLHttpRequest();
  	x.onload=x.onerror = function() {
  		// typeof callback === 'function' && callback(x.responseText);
      if(x.status === 200) {
        resolve({success: true, data: x.responseText});
      }else{
        resolve(null);
      }
  	};
  	x.open("POST", url, true);
  	x.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
  	x.send(params);
  });
}

// Grab information from system - synchronous and shouldn't ignore callback.
// NULL if the server didnt give us a 200 response
// success: true if the response was good, and data: provides the response info.
function get(url,callback){
	var x=new XMLHttpRequest();
  x.open('GET', url, false);
  x.send(null);
  if(x.status === 200){
    callback({success: true, data: x.responseText});
  }else{
    callback(null);
  }
}

// check API key function
// Returns true on authenticated key, a string on failed authenticated key, and
// null on bad response from server
function checkKey(key) {
  if(key !== "") { // Provided an API key
    var response = null;
    get('https://www.estibot.com/leads.external?a=auth&k='+key, function(a) {

      if(a.success === true) {
        var result = JSON.parse(a.data);
        // If key is good
        if(result.success){
          response = true;
        }else{ // Key is bad
          response = result.message;
        }
      }else{ // Server didn't respond properly
        response = null;
      }
    });
    return response;
  }
}

// Storage set - single function so we don't duplicate storage and error Checking
async function storeInfo(obj){
  await chrome.storage.sync.set(obj, function() {
    if(chrome.runtime.lastError) {console.error(chrome.runtime.lastError.message);}
  });
}

async function log(msg) {
  chrome.runtime.sendMessage({text:"logger", message: msg});
}

async function fetchInfo(obj){
  var results = null;
    await chrome.storage.sync.get(obj, function(i){
      results = i;
    });
  return results;
}

// -----------------------------------------------------------------------------
// Functions list End

// Listens for certain web pages to ask if the extension is active.
// TODO: Test this out with the web page.
chrome.runtime.onMessageExternal.addListener(function(request, sender, sendResponse) {
  if (request.text.includes("extension_exists"))
    sendResponse(true);
  else
    sendResponse(false);
});

// Notification button response
chrome.notifications.onButtonClicked.addListener(function(notifId, btnIdx) {
  if(btnIdx === 0){
    chrome.tabs.get(finished_mailer,function(i){
      // User wants to see the results, show them the results.
      chrome.windows.update(i.windowId,{focused:true},function(i){
        chrome.tabs.update(parseInt(finished_mailer),{active:true});
        finished_mailer = null;
      });
    });
  }else{
    finished_mailer = null;
  }
  chrome.notifications.clear(notifId);
});

// Installation event listener - Open the thank you page on install
chrome.runtime.onInstalled.addListener(function(details){
  if(details.reason === "install"){
    storeInfo({version:chrome.runtime.getManifest().version});
    chrome.tabs.create({url:"https://www.estibot.com/thank-you"});
  }else if(details.reason === "update"){
    storeInfo({version:chrome.runtime.getManifest().version});
  }
});

// Extension and content script listener.
// sender.tab.id <- the ID that you can use to respond to the tab if you need to message it
chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
  if(message.origin === 1){ // Script Content Origin
    switch(message.text){
      // An authentication key was provided one way or another, and the extension
      // Should attempt to authenticate the user with it.
      case "authentication_key":
        chrome.storage.sync.get({user_key:'',authenticated:false},function(items){
          // If already authenticated
          if(items.authenticated === true) {
            var valid_old_key = checkKey(items.user_key),
                valid_new_key = checkKey(message.key),
                same = (items.user_key === message.key);

            // If old key is still authenticated
            if(valid_old_key === true) {
              if(message.f){chrome.tabs.sendMessage(sender.tab.id,{text:"already"});}

              // And keys are the same...
              // if(same){
              //   if(message.f){chrome.tabs.sendMessage(sender.tab.id,{text:"already"});}
              // }else{ // And keys are not the same...
              //   if(message.f){chrome.tabs.sendMessage(sender.tab.id,{text:"error",error:"You are using an already activated authentication key. If you wish to change keys, you will need to do it manually.",default:true}); }
              // }
            }else if(valid_old_key !== null){ // If something went wrong with the key
              if(same){ // And the keys are the same...
                chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Error!", message:valid_old_key, iconUrl:"../images/48.png"});
                if(message.f){chrome.tabs.sendMessage(sender.tab.id,{text:"error",error:valid_old_key}); }
                storeInfo({error:valid_old_key,authenticated:false,success:null});
              }else if(valid_new_key === true){ // And the new key is authenticated... Change to the new key
                chrome.notifications.create("1", {type: "basic",title: "Estibot Leadmailer - Success!",message:"Your Authentication key has been renewed to your Estibot Leadmailer, and is now ready!",iconUrl: "../images/48.png"});
                if(message.f){chrome.tabs.sendMessage(sender.tab.id,{text:"confirmed"});}
                // update key and store it
                items.user_key = message.key;
                items.success = "Your Authentication key has been renewed. The Leadmailer is ready to be used!";
                storeInfo(items);
              }else{ // And something went wrong...
                if(message.f){chrome.tabs.sendMessage(sender.tab.id,{text:"error",error:valid_new_key,default:true}); }
              }
            }else{ // If there was a problem on the server side...
              if(message.f){ chrome.tabs.sendMessage(sender.tab.id, {text:"error"}); }
            }
          }else{ // If old key is not authenticated / doesn't exist
            var valid_new_key = checkKey(message.key);

            // and new key is good
            if(valid_new_key === true){
              chrome.storage.sync.set({user_key:message.key,authenticated:true,error:null,success:"The Leadmailer is ready to be used!",skipped:false}, function() {
                chrome.notifications.create("1", {type: "basic",title: "Estibot Leadmailer - Success!",message:"Authentication key has been added to your Estibot Leadmailer, and is now ready!",iconUrl: "../images/48.png"});
                if(message.f){ chrome.tabs.sendMessage(sender.tab.id, {text:"confirmed"}); }
              });
            // If something went wrong.
            }else if(valid_new_key === null){
              if(message.f){ chrome.tabs.sendMessage(sender.tab.id, {text:"error"}); }
            }else{
              chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Error!", message:valid_new_key, iconUrl:"../images/48.png"});
              if(message.f){ chrome.tabs.sendMessage(sender.tab.id, {text:"error",error:valid_new_key}); }
              storeInfo({error:valid_new_key});
            }
          }
        });
        break;
      // Import the session id into the queue list that was generated by the user into the extension.
      case "import_mail":
          if(mailer.active === true) {
            chrome.tabs.sendMessage(parseInt(sender.tab.id),{text:"f",reason:"bad get response",data:"Mailer is currently active. Come back later once the mailer is not active."});
            return;
          }

          chrome.storage.sync.get({user_key:'',authenticated:false,current_queue:[],queue_size:0,error:null},function(items){
            if(items.authenticated === false) {
              chrome.tabs.sendMessage(parseInt(sender.tab.id),{text:"f",data:items.error});
              return;
            }
            // Check that the session is legitimate
            get('https://www.estibot.com/leads.external?a=get&k='+items.user_key+'&session='+message.session_id, function(response) {
              console.log("Response: "+response.success);
              // If the XMLHttpRequest failed
              if(!response || response.success === false) {
                chrome.tabs.sendMessage(parseInt(sender.tab.id),{text:"f",reason:"bad get response",data:response});
                return;
              }
              // If Message given from site said it failed
              var new_data = JSON.parse(response.data);
              if(new_data.success !== true) {
                chrome.tabs.sendMessage(parseInt(sender.tab.id),{text:"f",reason:"site response failed",data:new_data.message});
                if(new_data.message.includes("Your EstiBot account is expired")){
                  items.authenticated = false;
                }
                items.error = new_data.message;
                storeInfo(items);
                return;
              }
              // Update queue and mailing size and insert it for storage
              items.current_queue.push(message.session_id);
              items.queue_size += new_data.results.total;

              items.success = items.error = items.skipped = null;

              chrome.storage.sync.set(items, function() {
                if(chrome.runtime.lastError) {
                    chrome.Message(parseInt(sender.tab.id),{text:"f",error:"There is no more room in the queue."});
                    return;
                }
                chrome.tabs.sendMessage(parseInt(sender.tab.id),{text:"s"},function(a){});
              });
            }); // End get method function
          }); // End chrome storage get
        break;
      // Mailing finished. Update queue and inform client
      case "mailing_complete":
          chrome.storage.sync.get({skipped:false},function(items){
            if(message.method.includes("gmail")){
              finished_mailer=sender.tab.id;
              // chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Complete!",message:"Leadmailer has finished mailing on your behalf!",iconUrl:"../images/48.png",buttons:[{title:"Show me"},{title:"Close"}]});
              chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Complete!",message:"Emailing completed. Please check your lead email history for details.",iconUrl:"../images/48.png",buttons:[{title:"Show me"},{title:"Close"}]});
            }else{
              // chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Complete!",message:"Leadmailer has finished mailing on your behalf!",iconUrl:"../images/48.png"});
              // Emailing completed. Please check your lead email history for details.
              chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Complete!",message:"Emailing completed. Please check your lead email history for details.",iconUrl:"../images/48.png"});
            }
            mailer.active = false;
            mailer.tab_id = null;
            chrome.runtime.sendMessage({text:"success",success:"Finished sending emails.",skipped:items.skipped});
            // storeInfo({error:null,success:"Finished sending emails.",skipped:false})
            storeInfo({success:"Finished sending emails",active_mailer:false});
          });
        break;
      // Indicator that a session has been finished and can be removed.
      case "mailing_section_done":
          chrome.storage.sync.get({current_queue:[]},function(item){
            // /* Hidden temporarily
            chrome.runtime.sendMessage({text:"update_count",session:true});
            // Get rid of session because it's finished
            if(item.current_queue.length !== 0){
              item.current_queue.shift();
            }
            // */

            // reset index to 0 for start of next session
            item.last_index = 0;

            storeInfo(item);
          });
        break;
      // Update mailer progress
      case "mailing_progress":
          if(!mailer.active && mailer.tab_id === sender.tab.id){
            mailer.active = true;
          }
          if(message.method.includes("gmail")){
            chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Mailing in Progress..",message:"Your emails are being sent. Browse the internet while you wait (but make sure you don't close the email tab!)",iconUrl:"../images/48.png",progress:message.percent});
          }else{
            chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Mailing in Progress..",message:"Your emails are being sent. Grab a bite to eat while you wait (but make sure you don't interfere with the email tab!)",iconUrl:"../images/48.png",progress:message.percent});
          }

          // When the progress notification starts initially at 0 percent, there is nothing else to do.
          if(!message.id){ break; }

          chrome.storage.sync.get({user_key:'',queue_size:0,sent_today:0,sent_total:0,last_index:0}, function(i) {
            post('https://www.estibot.com/leads.external', "a=log&k=" + i.user_key + "&data=" +JSON.stringify({success: 1,message: "",id: message.id,session_id: message.sid,method:message.method,to_email:message.to,from_email:message.from,subject:message.subject,email_message:message.body}),function(a){

              if(a !== undefined && a !== null) {
                var r = JSON.parse(a.data);

                if(r.success) {
                  // Increment sent size
                  i.sent_today = parseInt(r.results.data.stats_24);
                  i.sent_total = parseInt(r.results.data.stats_all);
                }else{
                  // TODO: Account expired or did some other error.
                  chrome.tabs.sendMessage(sender.tab.id,{text:"stop_mailer",message:r.message});
                  mailer.active = false;
                  mailer.tab_id = null;
                  ++i.sent_today;
                  ++i.sent_total;
                  if(r.message.includes("Your EstiBot account is expired")){
                    i.authenticated=false;
                    chrome.runtime.sendMessage({text:"error"});
                  }
                  i.error = r.message;
                  i.success = null;
                }

                i.last_index += 1;

                if(i.queue_size > 0) {
                  --i.queue_size;
                }

                // Update values in real time if extension is open.
                chrome.runtime.sendMessage({text:"update_count",queue:true,sent:true});
                storeInfo(i);
              }else{
                // sendResponse("The extension got no response from the servers. The extension can't continue sending emails.");
                chrome.tabs.sendMessage(sender.tab.id,{text:"stop_mailer",message:"The extension got no response from the servers. The extension can't continue sending emails."});
                storeInfo({error:"The extension got no response from the servers. The extension can't continue sending emails.",success:null});
                mailer.active = false;
                mailer.tab_id = null;
              }
            });
          }); // End of Storage get
          // */
        break;
      // The extension skipped this email because server told us to.
      case "mail_skipped":
          // sendResponse(true);
          // break;
          if(message.method.includes("gmail")){
            chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Mailing in Progress..",message:"Your emails are being sent. Browse the internet while you wait (but make sure you don't close the email tab!)",iconUrl:"../images/48.png",progress:message.percent});
          }else{
            chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Mailing in Progress..",message:"Your emails are being sent. Grab a bite to eat while you wait (but make sure you don't interfere with the email tab!)",iconUrl:"../images/48.png",progress:message.percent});
          }

          chrome.storage.sync.get({user_key:''},function(i){
            post('https://www.estibot.com/leads.external',"a=log&k="+i.user_key+"&data="+JSON.stringify({success:0,message:message.error,id:message.id,session_id:message.sid,method:message.method,to_email:message.to,from_email:message.from,subject:message.subject,email_message:message.body}),function(a){
              if(a !== undefined && a !== null) {
                chrome.storage.sync.get({queue_size:0,last_index:0},function(item){
                  var results = JSON.parse(a.data);

                  if(results.success === false){
                    if(results.message.includes("Your EstiBot account is expired")){
                      item.authenticated = false;
                    }
                    // sendResponse(results.message);
                    chrome.tabs.sendMessage(mailer.tab_id,{text:"stop_mailer",message:results.message});
                    mailer.active = false;
                    mailer.tab_id = null;
                  }

                  item.last_index += 1;
                  if(item.queue_size > 0) {
                    --item.queue_size;
                  }
                  i.skipped = true;
                  storeInfo(i);
                });
              }else{
                // If server doesn't respond, then don't do anything.
                // sendResponse("The extension got no response from the servers. The extension can't continue sending emails.");
                chrome.tabs.sendMessage(mailer.tab_id,{text:"stop_mailer",message:"The extension got no response from the servers. The extension can't continue sending emails."});
                mailer.active = false;
                mailer.tab_id = null;
              }
            });
          });
        break;
      // Error handling of mailer failing for whatever reason.
      case "mailing_failed":
          mailer.active = false;
          mailer.tab_id = null;

          if(message.method.includes("gmail")){
            finished_mailer=sender.tab.id;
            if(message.error){
              chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Error!",message:message.error,iconUrl:"../images/48.png",progress:message.percent,buttons:[{title:"Show me"},{title:"Close"}]});
            }else{
              chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Error!",message:"Oh no... It seems that something has gone wrong.",iconUrl:"../images/48.png",progress:message.percent,buttons:[{title:"Show me"},{title:"Close"}]});
            }
          }else{
            if(message.error){
              chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Error!",message:message.error,iconUrl:"../images/48.png",progress:message.percent});
            }else{
              chrome.notifications.create("1",{type:"progress",title:"Estibot Leadmailer - Error!",message:"Oh no... It seems that something has gone wrong.",iconUrl:"../images/48.png",progress:message.percent});
            }
          }

          storeInfo({error:message.error,success:null,active_mailer:false});

          chrome.storage.sync.get({user_key:''}, function(i) {
            post('https://www.estibot.com/leads.external',"a=log&k="+i.user_key+"&data="+JSON.stringify({success:0,message:message.error,id:message.id,session_id:message.sid,method:message.method,to_email:message.to,from_email:message.from,subject:message.subject,email_message:message.body}),function(r){
              // Response from server
              // if(r === undefined || r === null || r.success !== true) {
              //   sendResponse("The extension got no response from the servers. The extension can't continue sending emails.");
              // }
            }); // End of post
          }); // End of storage get
        break;
      case "mailing_paused":
          mailer.active = false;
          mailer.tab_id = null;
          chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Paused",message:message.message,iconUrl:"../images/48.png"});
          storeInfo({error:null,success:message.message});
        break;
      // If the email tab was closed while it was running
      case "mail_tab_close":
          if(mailer.tab_id === sender.tab.id && mailer.active === true) {
            chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Error!",message:"The mailer has stopped working because the mailer has been closed.",iconUrl:"../images/48.png"});
            mailer.active = false;
            mailer.tab_id = null;
            storeInfo({error:"Tab was closed while mailer was running.",success:null});
          }
        break;
      default:
    }
  }else if(message.origin === 2){ // Extension Origin
    switch(message.text){
      case "send_emails":
          if(mailer.active === true) {
            chrome.runtime.sendMessage({text:"error",error:"Mailer already active"});
            return;
          }
          chrome.storage.sync.get({current_queue:[],queue_size:0,user_key:'',error:null,last_index:0},function(item){
            if(item.queue_size !== 0 && item.current_queue.length !== 0) {
              get('https://www.estibot.com/leads.external?a=get&k='+item.user_key+'&session='+item.current_queue[0],function(info){
                if(info && info.success === true) {
                  var result = JSON.parse(info.data);

                  if(result.success) {
                    // Send message to the tab
                    chrome.runtime.sendMessage({text:"close"});
                    chrome.tabs.sendMessage(parseInt(message.tab_id),{text:"send_email",data:JSON.stringify([result.results.data]),index:item.last_index});
                    storeInfo({error:null,success:null,active_mailer:true,skipped:false});
                    mailer.tab_id = message.tab_id;
                  }else{
                    if(result.message.includes("Your EstiBot account is expired")){
                      item.authenticated = false;
                    }
                    item.error = result.message;
                    item.success = null;

                    storeInfo(item);
                    chrome.runtime.sendMessage({text:"error",error:result.message});
                    chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Error!",message:result.message,iconUrl:"../images/48.png"});
                    return;
                  }
                }
              });
            }else{ // Tell user there are no emails in queue
              storeInfo({error:null,success:null});
              chrome.runtime.sendMessage({text:"error",error:'No leads in queue. Click '});
            }
          });
        break;
      case "send_emails_all":
          if(mailer.active === true) {
            chrome.runtime.sendMessage({text:"error",error:"Mailer already active"});
            return;
          }
          chrome.storage.sync.get({current_queue:[],queue_size:0,user_key:'',error:null,last_index:0},function(item){
            if(item.queue_size !== 0 && item.current_queue.length !== 0) {
              var listing = [],
                  index = item.current_queue.length,
                  is_error = false;

              for(var i = 0; i < index; ++i) {
                get('https://www.estibot.com/leads.external?a=get&k=' + item.user_key + '&session=' + item.current_queue[i], function(info) {
                  if(info !== null && info.success === true) {
                    var result = JSON.parse(info.data);
                    if(result.success){
                      listing.push(result.results.data);
                    }else{
                      if(result.message.includes("Your EstiBot account is expired")){
                        item.authenticated = false;
                      }
                      item.error = result.message;
                      item.success = null;
                      storeInfo(item);

                      chrome.runtime.sendMessage({text:"error",error:result.message,success:null,skipped:null});
                      chrome.notifications.create("1",{type:"basic",title:"Estibot Leadmailer - Error!",message:result.message,iconUrl:"../images/48.png"});
                      is_error = true;
                    }
                  }
                });
                if(is_error){
                  break;
                }
              }

              if(is_error) {
                return;
              }else{
                chrome.runtime.sendMessage({text:"close"},function(i){});
                chrome.tabs.sendMessage(parseInt(message.tab_id),{text:"send_email",data:JSON.stringify(listing),index:item.last_index});
                storeInfo({error:null,success:null,active_mailer:true,skipped:false});
                mailer.tab_id = message.tab_id;
              }
            }else{ // Tell user there are no emails in queue
              storeInfo({error:null,success:null});
              chrome.runtime.sendMessage({text:"error",error:'No leads in queue. Click '});
            }
          });
        break;
      case "stop_mailer":
          if(mailer.active === true){
            chrome.tabs.sendMessage(mailer.tab_id,{text:"stop_mailer",message:"You have paused the leadmailer.",pause:true});
            mailer.active = false;
            mailer.tab_id = null;
          }
        break;
      default:
    }
  }
  return;
});
