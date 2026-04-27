Email: owner@example.com
Password: admin123

# Django_backend
cd e:/MCCIA/inv/backend
python -m venv venv  #to create venv
.\venv\Scripts\Activate.ps1 #to start venv
python manage.py runserver


# Celery worker 
cd e:/MCCIA/inv/backend
.\venv\Scripts\Activate.ps1
celery -A config worker -l info


# frontend
cd e:/MCCIA/inv/frontend
npm run dev


Done. Now you just need to fill in the App Password. Here's exactly how to get it:

Go to myaccount.google.com → Security

Make sure 2-Step Verification is ON

Search for "App Passwords" in the search bar

Select app: Mail → device: Other → type Inventory App → click Generate

Copy the 16-character code Google shows you

Paste it into .env on the GMAIL_APP_PASSWORD= line

Then restart the Django server. The "Forgot password?" flow will now send a real email to mcciaexplore@gmail.com.


