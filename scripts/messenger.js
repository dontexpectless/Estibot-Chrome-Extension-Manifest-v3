/* 
  this script is responsible for sending emails
  updated: 2022-12-12
*/

$(document).ready(function(){
  var mail_type = "gmail",
      interrupt_mailer = false,
      run_active = true,
      run_message = "";

  $(window).on("unload",function(e){
    if(mail_type !== null){
      chrome.extension.sendMessage({origin:1,text:"mail_tab_close"});
    }
  });

  // Synchronous Sleep function - Makes sure pauses are in the script at times.
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function send_message_new(message){
    return new Promise((resolve, reject) => {
      message.origin = 1;
      message.method = mail_type;
      chrome.extension.sendMessage(message,function(msg){
        if(msg !== undefined){
          resolve(msg);
        }else{
          resolve(null);
        }
      });
    });
  }

    // Getting information
    function get(url) {
        return new Promise(function (resolve, reject) {
            var xhr = new XMLHttpRequest();
            xhr.open('get', url, true);
            xhr.responseType = 'json';
            xhr.onload = function () {
                if (this.status == 200) {
                    resolve({ success: true, data: this.response });
                } else {
                    reject(this.status);
                }
            };
            xhr.send();
        });
    }

  function trim_domain(url) {
    var this_domain = url.match(/(?:https?:\/\/)?(?:www\.)?(.*?)\//);
    return this_domain[this_domain.length -1];
  }

  function send_message(message, callback) {
    message.origin = 1;
    message.method = mail_type;
    chrome.extension.sendMessage(message,function(){});
  }

  // Generate random number between min and max
  function getRandomArbitrary(min, max) {
      return Math.floor(Math.random()*((max+1)-min)+min);
  }

  // Sending emails function - Given primary data, use the data and send
  // emails on behalf of the user.
  async function gmailer(primary_data, index){
    if(index === undefined) {
      index = 0;
    }
    mail_type = "gmail";

    var url = window.location.href,
        from_email = document.title.split(" - ")[1],
        currentProgress = 0,
        elem = $('.T-I-KE');

    send_message({text:"mailing_progress",percent:0});

    try {
      var total = 0, count = 0, j = 0, message = "";

      for(var a = 0, size = primary_data.length; a < size; ++a) {
        total += primary_data[a].length;
      }

      if(index > 0) {
        j = index;
        total -= index;
      }

      for(var i = 0, size = primary_data.length; i < size; ++i) {
        for (var size2 = primary_data[i].length; j < size2; ++j) {
          await sleep(500);

          var email_obj = primary_data[i][j],
              fail_get = false;

          // Calculate percentage
          ++count;
          currentProgress = Math.ceil((count/total)*100);

          // Checks the to be sent to email for recently sent to, so we don't email a person with too many emails.
          var r = await get('https://www.estibot.com/leads.external?a=validate&e='+email_obj.email);
          //var r={'data':{'success':true}};

          if(r === undefined || r === null || r.data.success !== true) {

            // Bad response from server, stop sending
            if(r === undefined || r === null){
              message = "The extension did not get a response from the estibot servers. The extension can't continue sending emails.";
              send_message({text:"mailing_failed",percent:currentProgress,error:message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
              throw "error";
            }else{ // Server says to skip
              message = r.data.message;
            }
            fail_get = true;
          }else if(!run_active){
            if(run_active === false){
              send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            }
            throw "error";
          }

          if(fail_get) {
            send_message({text:"logger", message: message});
            await send_message_new({text:"mail_skipped",from:from_email,error:message,percent:currentProgress,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,subject:email_obj.subject,body:email_obj.message}).then(function(msg){
              message = "";
              // If something went wrong.
              if(!run_active){
                if(run_active === false){
                  send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
                }
                throw "error";
              }
            });
            continue;
          }

          // Click compose mail
          elem.click();
          await sleep(2000);

          $('.eV :input').val( email_obj.email);/*2022-12-12*/
          document.getElementsByName('to')[0].value = email_obj.email;
          document.getElementsByName('subjectbox')[0].value = email_obj.subject;
          $('[role=textbox]').html(email_obj.message);
          
          await sleep(1000);
          document.getElementsByClassName("aoO")[0].click(); // Send email
          await sleep(3000);

          // console.log($('[name=ok]'), $('[name=ok]').length);
          // If the limit of emails allowed to be sent has been reached.
          if($('[name=ok]').length !== 0 && $('*:contains("You have reached a limit for sending mail")').length!==0){
            send_message({text:"mailing_failed",percent:currentProgress,total:size,error:"The Gmail mailer has reached its limit",id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            throw "Error";
          }

          // Did a message saying "your message has been sent" show up?
          if($('#link_vsm') !== null) {
            // Update progress, check for errors.
            await send_message_new({text:"mailing_progress",percent:currentProgress,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message}).then(function(msg){
              // If any errors, stop the mailer immediately.
              if(!run_active){
                if(run_active === false){
                  send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
                }
                throw "error";
              }
            });
          } else {
            send_message({text:"mailing_failed",percent:currentProgress,total:size,error:"Mailer could not send because it was denied.",id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            throw "error";
          }
          await sleep(500);
        }
        j = 0;
        await send_message({text:"mailing_section_done"});
      }
      send_message({text:"mailing_complete"});
    } catch(err) {
      // If the client paused the mailer...
      if(run_active === null){
        send_message({text:"mailing_paused",message:run_message});
      }

      console.error(err);
      run_active = true;
      run_message = "";
    }
  } // End of Google Mailer


  // Start of Yahoo Mailer
  async function yahooMailer(primary_data, index) {
    if(index === undefined) {
      index = 0;
    }
    mail_type = "yahoo";

    var from_email = document.title.split(" - ")[1];


    await sleep(1000);

    try {
      if($('.btn.callout-btn-cancel')){
        $('.btn.callout-btn-cancel').click();
      }

      var total = 0, count = 0, j = 0, message = "";

      for(var a = 0, size = primary_data.length; a < size; ++a) {
        total += primary_data[a].length;
      }

      if(index > 0) {
        j = index;
        total -= index;
      }

      send_message({text:"mailing_progress",percent:0},function(){});

      for(var i = 0, size = primary_data.length; i < size; ++i) {
        for (var size2 = primary_data[i].length; j < size2; ++j) {
          await sleep(500);

          var email_obj = primary_data[i][j],
              fail_get = false;

          // Calculate percentage
          ++count;
          currentProgress = Math.ceil((count/total)*100);

          // Checks the to be sent to email for recently sent to, so we don't spam a person with too many emails.
          var r = await get('https://www.estibot.com/leads.external?a=validate&e='+email_obj.email);

          if(r === undefined || r === null || r.data.success !== true) {
            // Bad response from server, stop sending
            if(r === undefined || r === null){
              message = "The extension did not get a response from the servers. The extension can't continue sending emails.";
              send_message({text:"mailing_failed",percent:currentProgress,error:message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
              throw "error";
            }else{ // Server says to skip
              message = r.data.message;
            }

            fail_get = true;
          }else if(!run_active){
            if(run_active === false){
              send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            }
            throw "error";
          }

          if(fail_get) {
            await send_message_new({text:"mail_skipped",from:from_email,error:message,percent:currentProgress,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,subject:email_obj.subject,body:email_obj.message}).then(function(msg){
              message = "";
              // If something went wrong.
              if(!run_active){
                if(run_active === false){
                  send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
                }
                throw "error";
              }
            });
            continue;
          }

          // Click compose mail
          $('[title=Compose]').click();

          await sleep(1250);

          // Real email loader
          $('#to-field').focus().click().val(email_obj.email).blur();
          $('#subject-field').val(email_obj.subject);
          $('#rtetext').prepend(email_obj.message);

          await sleep(1250);

          $('[data-action=send]').click(); // Send email

          await sleep(1750);

          // If the mailer tells us we can't send any more
          if($('#modalOverlay')) {
            var text = $('#modalOverlay').html();
            if(text !== undefined && text.match(/Unable to send message/)[0].includes("Unable to send message")){
              send_message({text:"mailing_failed",percent:currentProgress,total:size,error:"The leadmailer has reached its limit",id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
              throw "Error";
            }
          }

          if($('.notification-text') !== null) {
            // Update progress, check for errors.
            await send_message_new({text:"mailing_progress",percent:currentProgress,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message}).then(function(msg){
              // If any errors, stop the mailer immediately.
              if(!run_active){
                if(run_active === false){
                  send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
                }
                throw "error";
              }
            });
          } else {
            send_message({text:"mailing_failed",percent:currentProgress,total:size,error:"Mailer could not send because it was denied",id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            throw "error";
          }
          await sleep(1000);
        }
        j = 0;
        await send_message({text:"mailing_section_done"});
      }
      send_message({text:"mailing_complete"});
    } catch(err) {
      // If the client paused the mailer...
      if(run_active === null){
        send_message({text:"mailing_paused",message:run_message});
      }

      run_active = true;
      run_message = "";
    }
  }

  // Client needs to leave mailer tab active and focused in order to have things work without
  async function hotmailer(primary_data, index){
    if(index === undefined) {
      index = 0;
    }
    mail_type = "outlook";

    var from_email = document.title.split(" - ")[1];

    try {
      var total = 0, count = 0, j = 0, message = "";

      for(var a = 0, size = primary_data.length; a < size; ++a) {
        total += primary_data[a].length;
      }


      if(index > 0) {
        j = index;
        total -= index;
      }

      send_message({text:"mailing_progress",percent:0},function(){});

      for(var i = 0, size = primary_data.length; i < size; ++i) {
        for (var size2 = primary_data[i].length; j < size2; ++j) {
          await sleep(750);

          var email_obj = primary_data[i][j],
              fail_get = false;

          // Calculate percentage
          ++count;
          currentProgress = Math.ceil((count/total)*100);

          // Checks the to be sent to email for recently sent to, so we don't spam a person with too many emails.
          var r = await get('https://www.estibot.com/leads.external?a=validate&e='+email_obj.email);
          if(r === undefined || r === null || r.data.success !== true) {

            // Bad response from server, stop sending
            if(r === undefined || r === null){
              message = "The extension did not get a response from the servers. The extension can't continue sending emails.";
              send_message({text:"mailing_failed",percent:currentProgress,error:message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
              throw "error";
            }else{ // Server says to skip
              message = r.data.message;
            }

            fail_get = true;
          }else if(!run_active){
            if(run_active === false){
              send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            }
            throw "error";
          }
          
          if(fail_get) {
            await send_message_new({text:"mail_skipped",from:from_email,error:message,percent:currentProgress,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,subject:email_obj.subject,body:email_obj.message}).then(function(msg){
              message = "";
              // If something went wrong.
              if(!run_active){
                if(run_active === false){
                  send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
                }
                throw "error";
              }
            });
            continue;
          }

          $('._fce_e.ms-bgc-tlr-h > button')[0].click(); // compose message

          await sleep(1250);

          // Real email loader
          $('[aria-label=To]').focus().click().val(email_obj.email).blur();
          $('[aria-label=Subject\\,]').focus().click().val(email_obj.subject).blur();
          $('[aria-label=Message\\ body] > p')[0].innerHTML = email_obj.message;

          // idea: get rid of default signature?
          if($('#divtagdefaultwrapper')) {
            $('#divtagdefaultwrapper').empty();
          }

          await sleep(1250);

          $('[aria-label=Send]')[1].click();

          await sleep(1750);
          if($('._db_E').length !== 0){
            await send_message({text:"mailing_failed",percent:currentProgress,total:size,error:"Mailer could not send because of possible interference",id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
            throw "Error";
          }

          // Get an error message saying we can't send anymore
          if($('._db_M') !== null && $('._db_M').find('.InfobarImmediateTextContainer')[0] !== undefined) {
            var text = $('._db_M').find('.InfobarImmediateTextContainer')[0].html();
            if(text !== undefined && text.match(/daily limit/)[0]){
              await send_message({text:"mailing_failed",percent:currentProgress,total:size,error:"Mailer could not send because the limit was reached",id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
              throw "Error";
            }
          }
          // Update progress, check for errors.
          await send_message_new({text:"mailing_progress",percent:currentProgress,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message}).then(function(msg){
            // If any errors, stop the mailer immediately.
            if(!run_active){
              if(run_active === false){
                send_message({text:"mailing_failed",percent:currentProgress,total:size,error:run_message,id:email_obj.id,sid:email_obj.session_id,to:email_obj.email,from:from_email,subject:email_obj.subject,body:email_obj.message});
              }
              throw "error";
            }
          });
        }
        j = 0;
        await send_message({text:"mailing_section_done"});
      }
      index = 0;
      send_message({text:"mailing_complete"});
    }catch(e){
      // If the client paused the mailer...
      if(run_active === null){
        send_message({text:"mailing_paused",message:run_message});
      }

      run_active = true;
      run_message = "";
    }
  }

  // Listen for messages from the extension.
  chrome.extension.onMessage.addListener(function(message,sender,sendResponse){
    if(message.text == "send_email") {
      var url = trim_domain(window.location.href);
      if(url.includes("mail.google.com")){
        gmailer(JSON.parse(message.data),message.index);
      }else if(url.includes("mail.yahoo.com")){
        yahooMailer(JSON.parse(message.data),message.index);
      }else if(url.includes("outlook.live.com")){
        hotmailer(JSON.parse(message.data),message.index);
      }else {
        console.log('unrecognized mailer', url);
      }
    }else if(message.text == "stop_mailer"){
      if(message.pause){
        run_active = null;
      }else{
        run_active = false;
      }
      run_message = message.message;
    }
    return;
  });
}); // End of document ready
