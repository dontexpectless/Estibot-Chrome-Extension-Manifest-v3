// Content Script - Authenticate a user when they either load from
chrome.extension.onMessage.addListener(function(message,sender,sendResponse){
  // console.log(message);
  switch (message.text) {
    case "confirmed": // Authentication successful
        var el = document.createElement("span");
        el.innerHTML = " Done!";
        el.style.display = "None";
        el.id = "complete";
        $('p.center-block-message')[0].append(el);
        setTimeout(function() {
          $('#complete').fadeIn("slow");
        }, 1000);
      break;
    case "error": // Authentication failed
        $('p.center-block-message')[0].id = "error";
        $('#error').fadeOut("slow", function() {
          var link = document.createElement('a');
          link.href = 'https://www.estibot.com/account.settings';
          link.text = "Here.";

          if(message.error){
            if(message.default){
              $('#error').text("Error: " + message.error + " Go to the account settings of your Estibot account to activate the Estibot Leadmailer extension manually. To visit your account settings, click ").append(link).fadeIn("slow");
            }else{
              $('#error').text("Error: " + message.error).fadeIn("slow");
            }
          }else{
            $('#error').text("The server failed to respond. Refresh the page to try again, or go to the account settings of your Estibot account to activate the Estibot Leadmailer extension manually, you can get there by clicking ").append(link).fadeIn("slow");
          }
        });
      break;
    case "already": // Authentication has already been done and so we don't know if we want to override it.
        $('p.center-block-message')[0].id = "notice";
        $('#notice').fadeOut("slow", function() {
          var link = document.createElement('a');
          link.href = 'https://www.estibot.com/account.settings';
          link.text = "Here.";
          $('#notice').text("Your authentication key is already activated. If you wish to change your authentication key, do it manually in the extension. To visit your account settings page, click ").append(link).fadeIn("slow");
        });
      break;
  }
});

// Automatic authentication key grabber scripts
$(function() {
  var k = $('#api_key').text(),
      url = window.location.href;
  if(k === ""){
    if(!$('.pad-top.col-lg-7.col-md-7')[0]){
      return;
    }
    k = $('.pad-top.col-lg-7.col-md-7')[0].innerHTML.split('<div')[0];
    k = k.replace(/\s+/g, '');
  }
  if(url.includes("thank-you")) {
    chrome.extension.sendMessage({origin:1, text: "authentication_key", key:k, f:true});
  }else{
    chrome.extension.sendMessage({origin:1, text: "authentication_key", key:k});
  }
});
