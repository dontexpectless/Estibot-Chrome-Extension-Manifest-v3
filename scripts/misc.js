// Disable action tab so that the user has to authenticate first
function disableExtension(){
  $('#authentication_tab_redirect').parent().removeClass("disabled").addClass("active");
  $('#statistics_tab_redirect, #action_tab_redirect').parent().removeClass("active").addClass("disabled");
  $('#statistics_tab, #action_tab').fadeOut("fast",function() {
    $('#authentication_tab').fadeIn("fast");
  });
}

function enableExtension(){
  // $('#authentication_tab_redirect').parent().removeClass("disabled").addClass("active");
  $('#statistics_tab_redirect, #action_tab_redirect').parent().removeClass("disabled");
  // $('#statistics_tab, #action_tab').fadeOut("fast",function() {
  //   $('#authentication_tab').fadeIn("fast");
  // });
}

// Trim a url so that the main url is left.
// Example: https://www.google.com/example -> google.com
function trim_domain(url) {
  var this_domain = url.match(/(?:https?:\/\/)?(?:www\.)?(.*?)\//);
  return this_domain[this_domain.length-1];
}

// Grab information from system - synchronous and shouldn't ignore callback.
function get(url,callback){
  var x=new XMLHttpRequest();
  x.onload=x.onerror=function(){typeof callback==='function'&&callback(x.responseText);};
  x.open('GET',url);
  x.send();
}

function logger(message) {
  console.log('logger', message);
  document.getElementById('logger').innerHTML = document.getElementById('logger').innerHTML + '<br />' + message;
}

// Listen for responses from background scripts
chrome.runtime.onMessage.addListener(function(message,sender,sendResponse){
  sendResponse({});
  // console.log(message.text, message.error);
  switch (message.text) {
    case "logger":
      logger(message.message);
      break;
    // Update latest message
    case "success":
        if(message.success) {
          if(message.skipped){
            var el = document.createElement('a');
            el.text = "some";
            el.href = "https://www.estibot.com/lead.history";
            el.id = "lead_history";
            el.style.fontWeight = "bold";
            el.style.color = "white";

            $('#latest_message').css('padding', '25px 33px 25px 70px');
            $('#latest_message').append(message.success + ', ').append(el).append(' emails were not sent.').fadeIn("fast",function() {
              setTimeout(function() {
                $('#latest_message').fadeOut("fast", function() {$('#latest_message').css('padding', '31px 33px 31px 70px');})
              }, 5000);
            });

            document.getElementById('lead_history').addEventListener("click", function(){
              chrome.tabs.create({url:"https://www.estibot.com/lead.history"});
            });
          }else{
            $('#latest_message').text(message.success).fadeIn("fast");
          }
        }
        logger($('#latest_message').text());
      break;
    // Update error messages
    case "error":
        // If the error is temporary, and insignificant.
        if(message.error) {
          if(message.error.includes("Your EstiBot account is expired")){
            $('#authentication_tab_redirect').click();
            $('#authentication_error').text(message.error).fadeIn("slow");
            chrome.storage.sync.set({authenticated:false});
            disableExtension();
          }else if(message.error.includes("No leads in queue. Click")){
            // console.log("here");
            var el = document.createElement("a");
            el.href = "https://www.estibot.com/lead.guide#extension";
            el.text = "here";
            el.style.fontWeight = "bold";
            el.style.color = "white";
            el.id = "help_here";
            $('#no_leads_in_queue').text(message.error).append(el).append(" for help").fadeIn("slow");
            document.getElementById('help_here').addEventListener("click", function(){
              chrome.tabs.create({url:"https://www.estibot.com/lead.guide#extension"});
            });
          }
          logger(message.error);
          break;
        }

        // If the error is persistent and important enough to be stored.
        chrome.storage.sync.get({error:null},function(items){
          if(items.error) {
            if(items.error.includes("Your EstiBot account is expired") || items.error.includes("Invalid API key.")){
              chrome.storage.sync.set({authenticated:false});
              $('#authentication_error').text(items.error).fadeIn("slow");
              disableExtension();
            }
            logger(items.error);
          }
        });
      break;
    case "close":
        window.close();
    default:
  }
});

// Start of main function - runs when everything loads
$(function() {
  // Open account settings url page
  var open_url=(function(){
    chrome.tabs.create({url:"https://www.estibot.com/account.settings"});
  }),
  open_url_2 = (function(){
    chrome.tabs.create({url:"https://www.estibot.com/lead.guide"});
  }),
  open_url_3 = (function(){
    chrome.tabs.create({url:"https://www.estibot.com/lead.history"});
  }),
  // Authenticate user Function
  authenticate_user = (function() {
    chrome.storage.sync.get({user_key:'',authenticated:false}, function(item){
      var new_key = $('#name').val();

      if(new_key.length < 25) {
        $('#authentication_error').text("Invalid Authentication Key. The key should be at least 25 characters long.").fadeIn("fast",function(){
          setTimeout(function(){ $('#authentication_error').fadeOut("slow"); },5000);
        });
        return;
      }
      else if(item.user_key === new_key){
        if(item.authenticated){
          var el = document.createElement('a');
          el.href = 'https://www.estibot.com/account.settings';
          el.style.fontWeight = "bold";
          el.style.color = "white";
          el.id = "user_account";
          el.text = "here.";

          // Send message saying this key is already in use.
          $('#authentication_error').addClass('two_lines_error').text("This key is being used on this extension. If you are no longer authenticated, click ").append(el).fadeIn("fast",function(){
            setTimeout(function(){ $('#authentication_error').fadeOut("slow",function(){
              $('#authentication_error').removeClass('two_lines_error');
            }); },5000);
          });

          document.getElementById('user_account').addEventListener("click", function(){
            chrome.tabs.create({url:"https://www.estibot.com/account.settings"});
          });
          return;
        }
      }

      get('https://www.estibot.com/leads.external?a=auth&k=' + new_key, function(info){
        if(!info){
          $('#authentication_error').text("Failed to get a response from server. Please try again.").fadeIn("fast",function(){
            setTimeout(function(){ $('#authentication_error').fadeOut("slow"); },5000);
          });
          return;
        }

        var result = JSON.parse(info);

        if(result.success){
          $('#authentication_error').text("Successfully authenticated. Estibot Leadmailer is ready to be used!").addClass('two_lines_success').fadeIn("fast",function(){
            setTimeout(function(){ $('#authentication_error').fadeOut("slow",function(){
              $('#authentication_error').removeClass('two_lines_success');
            }); },5000);
            enableExtension();
          });
          chrome.storage.sync.set({user_key:new_key,authenticated:true,error:null});
        }else{
          $('#authentication_error').text(result.message).fadeIn("fast",function(){
            setTimeout(function(){ $('#authentication_error').fadeOut("slow"); },5000);
          });
        }
      });
    });
  }),
  // Help sign
  help=(function(){
    $('#authentication_error').css("display","none");
    $('#help').fadeIn("slow");
  }),
  // Remove authentication (test)
  clear_mails = (function() {
    chrome.storage.sync.set({current_queue:[],queue_size:0,last_index:0,error:null,success:null}, function() {
      $('#wait_total, #sess_total').text("0");
      $('#latest_message, #no_leads_in_queue').fadeOut("fast", function(){
        setTimeout(function(){$('#latest_message').text("Lead queue has been cleared.").fadeIn("fast");}, 500);
      });
    });
  }),
  // Send emails in session
  start_emails=(function(context) {
    chrome.storage.sync.get({queue_size:0}, function(i) {
      if(i.queue_size === 0) {
        $('#no_leads_in_queue').text("You have no emails in the queue.").fadeIn("fast");
        return;
      }

      chrome.tabs.query({currentWindow:true,active:true},function(tabs){
        var email_found = false;

        for(var i = 0; i < tabs.length; ++i) {
          var url = trim_domain(tabs[i].url),
              id = tabs[i].id;

          if(url.includes("mail.google.com") || url.includes("mail.yahoo.com") || url.includes("outlook.live.com")){
            // Send to background script telling what tab to send email from
            chrome.extension.sendMessage({origin:2,text:context,tab_id:id});
            email_found = true;
            break;
          }
        }

        if(!email_found){
          chrome.storage.sync.set({error:null,success:null});
          $('#no_leads_in_queue').addClass('two_lines_error').text("Please open a browser tab with your email account (ex: Gmail.com) to start sending emails.").fadeIn("fast");
        }
      }); // End of Tab Query
    });
  });

  // Add event listeners.
  document.getElementById('submit_key').addEventListener("click", authenticate_user);
  document.getElementById('help_key').addEventListener("click", open_url_2);
  document.getElementById('clear_mail').addEventListener("click", clear_mails);
  document.getElementById('open_url').addEventListener("click", open_url);
  document.getElementById('mail_all').addEventListener("click",function(){
    // console.log(this.value);
    if(this.value === "pause"){
      chrome.extension.sendMessage({origin:2,text:"stop_mailer"});
      $(this).text("Contact All Leads").val('');
      chrome.storage.sync.set({active_mailer:false});
    }else{
      start_emails("send_emails_all");
    }
  });
  document.getElementById('sent_today').addEventListener("click",open_url_3);
  // document.getElementById('mail_session').addEventListener("click",function(){start_emails("send_emails");});

  document.getElementById('log_tab_redirect').addEventListener("click",function(){
    $('#authentication_tab, #action_tab, #statistics_tab').css("display", "none");
    $('#log_tab').fadeIn("fast");
  });

  document.getElementById('statistics_tab_redirect').addEventListener("click",function(){
    chrome.storage.sync.get({authenticated:false},function(i){
      if(i.authenticated){
        $('#statistics_tab_redirect').parent().removeClass("disabled").addClass("active");
        $('#authentication_tab_redirect, #action_tab_redirect').parent().removeClass("active").addClass("disabled");
        $('#authentication_tab, #action_tab, #log_tab').css("display", "none");
        $('#statistics_tab').fadeIn("fast");
      }
    });
  });

  document.getElementById('authentication_tab_redirect').addEventListener("click",function(){
    $('#authentication_tab_redirect').parent().removeClass("disabled").addClass("active");
    $('#statistics_tab_redirect, #action_tab_redirect').parent().removeClass("active").addClass("disabled");
    $('#statistics_tab, #action_tab, #log_tab').css("display", "none");
    $('#authentication_tab').fadeIn("fast");
  });

  document.getElementById('action_tab_redirect').addEventListener("click",function(){
    chrome.storage.sync.get({authenticated:false},function(i){
      if(i.authenticated){
        $('#action_tab_redirect').parent().removeClass("disabled").addClass("active");
        $('#statistics_tab_redirect, #authentication_tab_redirect').parent().removeClass("active").addClass("disabled");
        $('#statistics_tab, #authentication_tab, #log_tab').css("display", "none");
        $('#action_tab').fadeIn("fast");
      }
    });
  });

  chrome.storage.sync.get({ //null,function(items){
    user_key:'',
    current_queue:[],
    open_mail_tabs:[],
    authenticated:false,
    active_mailer:false,
    skipped:false,
    queue_size:0,
    last_index:0,
    sent_total:0,
    sent_today:0,
    version:0,
    error:null,
    success:null,
    today:null
  },function(items){
    $('#name').val(items.user_key);

    if(items.active_mailer){
      $('#mail_all').text("Pause Leadmailer").val('pause');
    }

    // console.log(items.success, items.skipped);

    if(items.authenticated === true){
      document.getElementById('action_tab_redirect').click();
      // Check if today is a new day, if it is, force update at least the stats
      // of the client, including a check up on email tabs in case they shut
      // down without closing tabs. Also check if the user is still authenticated
      var check = new Date().getDate();

      if(items.today !== check) {
        items.success = null;
        get('https://www.estibot.com/leads.external?a=stats&k='+items.user_key,function(e){
          if(e !== undefined) {
            var r = JSON.parse(e);
            // Only reason it should fail is because user isn't authenticated anymore
            if(r.success === true) {
              items.sent_total = parseInt(r.results.data.stats_all);
              items.sent_today = parseInt(r.results.data.stats_24);
              items.today = check;
              $('#sent_today').text(items.sent_today);
              $('#sent_total').text(items.sent_total);
              chrome.storage.sync.set(items);
            }else{
              if(r.message.includes("Your EstiBot account is expired")){
                items.authenticated = false;
              }else{
                $('#authentication_error').val(r.message).fadeIn("fast");
              }
              items.error = r.message;
              chrome.storage.sync.set(items);

              disableExtension();
            }
          }
        }); // End of get callback
      }else{
        $('#sent_today').text(items.sent_today);
        $('#sent_total').text(items.sent_total);
      }
		}else {
      disableExtension();
    }


    if(items.error !== null) {
      if(items.error.includes("Your EstiBot account is expired")){
        document.getElementById('authentication_tab_redirect').click();
        $('#authentication_error').text(items.error).fadeIn("slow",function(){
          setTimeout(function(){ $('#authentication_error').fadeOut("slow"); },5000);
        });
        disableExtension();
      }else{
        $('#no_leads_in_queue').text(items.error).fadeIn("fast");
      }
    }

    if(items.success !== null){

      if(items.skipped){
        var el = document.createElement('a');
        el.text = "some";
        el.href = "https://www.estibot.com/lead.history";
        el.id = "lead_history";
        el.style.fontWeight = "bold";
        el.style.color = "white";

        $('#latest_message').css('padding', '25px 33px 25px 70px');
        $('#latest_message').append(items.success + ', ').append(el).append(' emails were not sent.').fadeIn("fast",function() {
          setTimeout(function() {
            $('#latest_message').fadeOut("fast", function() {$('#latest_message').css('padding', '31px 33px 31px 70px');})
          }, 5000);
        });
        document.getElementById('lead_history').addEventListener("click", function(){
          chrome.tabs.create({url:"https://www.estibot.com/lead.history"});
        });
      }else{
        $('#latest_message').text(items.success).fadeIn("fast");
        if(items.success.endsWith("ready to be used!")) {
          chrome.storage.sync.set({success:null});
        }

      }
    }

    if(items.current_queue.length === 0) {
      items.queue_size = 0;
      chrome.storage.sync.set({queue_size:0});
    }

    $('#wait_total').text(items.queue_size);
    $('#sess_total').text(items.current_queue.length);

    $('#exten_version').text("version " + items.version);
  });
});
